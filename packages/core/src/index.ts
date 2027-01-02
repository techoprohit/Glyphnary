export type Vec3 = readonly [number, number, number];
export type Vec4 = readonly [number, number, number, number];
export type Quat = Vec4;
export type Mat4 = Float64Array;
export type Transform = { translation: Vec3; rotation: Quat; scale: Vec3 };
export const identity = (): Transform => ({
	translation: [0, 0, 0],
	rotation: [0, 0, 0, 1],
	scale: [1, 1, 1],
});
function check(ok: boolean) {
	if (!ok) throw new RangeError("Invalid geometry or transform");
}
export function apply(m: Mat4, v: Vec4): Vec4 {
	const row = (i: number) =>
		m[i] * v[0] + m[i + 4] * v[1] + m[i + 8] * v[2] + m[i + 12] * v[3];
	return [row(0), row(1), row(2), row(3)];
}
export function mul(a: Mat4, b: Mat4) {
	const out = new Float64Array(16);
	for (let i = 0; i < 16; i += 4)
		out.set(apply(a, [b[i], b[i + 1], b[i + 2], b[i + 3]]), i);
	return out;
}
export const transpose = (m: Mat4) =>
	m.map((_, i) => m[(i % 4) * 4 + (i >> 2)]);
export function inverse(m: Mat4) {
	const a = Array.from({ length: 4 }, (_, i) =>
		Array.from({ length: 8 }, (_, j) =>
			j < 4 ? m[j * 4 + i] : Number(j === 4 + i),
		),
	);
	for (let i = 0; i < 4; i++) {
		for (let j = i + 1; j < 4; j++)
			if (Math.abs(a[j][i]) > Math.abs(a[i][i])) [a[i], a[j]] = [a[j], a[i]];
		const p = a[i][i];
		check(Number.isFinite(p) && p !== 0);
		a[i] = a[i].map((x) => x / p);
		for (let j = 0; j < 4; j++)
			if (i !== j) a[j] = a[j].map((x, k) => x - a[j][i] * a[i][k]);
	}
	return transpose(new Float64Array(a.flatMap((r) => r.slice(4))));
}
export function trs(t: Transform) {
	const {
		translation: [a, b, c],
		scale: [u, v, s],
		rotation: q,
	} = t;
	const n = Math.hypot(...q);
	check(
		[a, b, c, u, v, s, n].every(Number.isFinite) && Math.min(u, v, s, n) > 0,
	);
	const [x, y, z, w] = q.map((k) => k / n);
	return new Float64Array([
		(1 - 2 * (y * y + z * z)) * u,
		2 * (x * y + w * z) * u,
		2 * (x * z - w * y) * u,
		0,
		2 * (x * y - w * z) * v,
		(1 - 2 * (x * x + z * z)) * v,
		2 * (y * z + w * x) * v,
		0,
		2 * (x * z + w * y) * s,
		2 * (y * z - w * x) * s,
		(1 - 2 * (x * x + y * y)) * s,
		0,
		a,
		b,
		c,
		1,
	]);
}
export type Camera = {
	azimuth: number;
	elevation: number;
	distance: number;
	target: Vec3;
	near: number;
	far: number;
	fovY: number;
	orthoHeight: number;
	projection: "perspective" | "orthographic";
};
export const initial: Camera = {
	azimuth: 0.65,
	elevation: 0.48,
	distance: 8,
	target: [0, 0, 0],
	near: 0.1,
	far: 100,
	fovY: Math.PI / 3,
	orthoHeight: 9,
	projection: "perspective",
};
export function cameraMatrix(c: Camera, aspect: number) {
	const {
		near: n,
		far: f,
		azimuth: a,
		elevation: e,
		distance: d,
		fovY,
		orthoHeight: h,
		target,
	} = c;
	check(
		[n, f, a, e, d, fovY, h, ...target, aspect].every(Number.isFinite) &&
			Math.min(n, d, h, aspect, fovY) > 0 &&
			fovY < Math.PI &&
			f > n,
	);
	const pose = mul(
		mul(
			trs({
				...identity(),
				translation: target,
				rotation: [0, Math.sin(a / 2), 0, Math.cos(a / 2)],
			}),
			trs({
				...identity(),
				rotation: [-Math.sin(e / 2), 0, 0, Math.cos(e / 2)],
			}),
		),
		trs({ ...identity(), translation: [0, 0, d] }),
	);
	const p = c.projection === "perspective",
		k = p ? 1 / Math.tan(fovY / 2) : 2 / h;
	return mul(
		new Float64Array([
			k / aspect,
			0,
			0,
			0,
			0,
			k,
			0,
			0,
			0,
			0,
			(p ? f : 1) / (n - f),
			p ? -1 : 0,
			0,
			0,
			(n * (p ? f : 1)) / (n - f),
			p ? 0 : 1,
		]),
		inverse(pose),
	);
}
export interface MeshData {
	heightShading?: number;
	twoSided?: boolean;
	positions: Float32Array;
	normals: Float32Array;
	indices: Uint32Array;
}
export class Scene {
	private meshes = new Map<string, MeshData>();
	private nodes = new Map<
		string,
		{ parent: string | null; local: Mat4; mesh?: string }
	>();
	register(id: string, m: MeshData) {
		const { positions: p, normals: n, indices: i } = m;
		check(
			!!id &&
				!this.meshes.has(id) &&
				p.length === n.length &&
				p.length % 3 === 0 &&
				i.length > 0 &&
				i.length <= 750000 &&
				i.length % 3 === 0 &&
				i.every((x) => x < p.length / 3) &&
				p.every(Number.isFinite) &&
				n.every(Number.isFinite),
		);
		this.meshes.set(id, structuredClone(m));
	}
	add(id: string, t: Transform, parent: string | null = null, mesh?: string) {
		check(
			!!id &&
				!this.nodes.has(id) &&
				this.nodes.size < 200 &&
				(parent === null || this.nodes.has(parent)) &&
				(mesh === undefined || this.meshes.has(mesh)),
		);
		this.nodes.set(id, { local: trs(t), parent, mesh });
	}
	world(id: string): Mat4 {
		const obj = this.nodes.get(id);
		if (!obj) throw Error("Unknown object");
		return obj.parent
			? mul(this.world(obj.parent), obj.local)
			: obj.local.slice();
	}
	snapshot() {
		return Array.from(this.nodes, ([id, obj]) => ({
			id,
			world: this.world(id),
			mesh: obj.mesh ? this.meshes.get(obj.mesh) : undefined,
		}));
	}
}
export interface RenderSettings {
	columns: number;
	rows: number;
	glyphs: readonly string[];
	mode: "solid" | "wireframe" | "point";
	ambient: number;
	diffuse: number;
	lightDirection: Vec3;
	cellAspect: number;
	gamma: number;
	contrast: number;
	invert: boolean;
	foreground: string;
	background: string;
}
export interface RendererBackend {
	initialize(): Promise<void>;
	resize(columns: number, rows: number, width: number, height: number): void;
	render(
		scene: ReturnType<Scene["snapshot"]>,
		camera: Camera,
		settings: RenderSettings,
	): void;
	captureFrame(): Promise<{
		columns: number;
		rows: number;
		glyphIndices: Uint32Array;
		sceneRevision: number;
	}>;
	pick(x: number, y: number): Promise<string | null>;
	getCapabilities(): { backend: "cpu" | "webgpu" };
	dispose(): void;
}
export * from "./geometry";
