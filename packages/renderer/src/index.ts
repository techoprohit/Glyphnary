import {
	apply,
	cameraMatrix,
	inverse,
	mul,
	transpose,
	type RendererBackend,
	type Scene,
	type Camera,
	type RenderSettings,
} from "@glyphnary/core";
// Clip vertices carry xyzw followed by the transformed normal.
type Vertex = number[];
const planes = [
	([x, , , w]: Vertex) => w + x,
	([x, , , w]: Vertex) => w - x,
	([, y, , w]: Vertex) => w + y,
	([, y, , w]: Vertex) => w - y,
	([, , z]: Vertex) => z,
	([, , z, w]: Vertex) => w - z,
];
export function clip(poly: Vertex[]) {
	for (const distance of planes) {
		if (!poly.length) break;
		if (poly.every((v) => distance(v) >= 0)) continue;
		const next: Vertex[] = [];
		let a = poly[poly.length - 1],
			da = distance(a);
		for (const b of poly) {
			const db = distance(b);
			if (da < 0 !== db < 0)
				next.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)));
			if (db >= 0) next.push(b);
			a = b;
			da = db;
		}
		poly = next;
	}
	return poly;
}
function edge(a: Vertex, b: Vertex, x: number, y: number) {
	return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
}
function inclusive(a: Vertex, b: Vertex) {
	return a[1] > b[1] || (a[1] === b[1] && a[0] < b[0]);
}
export class CPU implements RendererBackend {
	columns = 0;
	rows = 0;
	revision = 0;
	depth = new Float32Array(0);
	ids = new Uint32Array(0);
	glyphs = new Uint32Array(0);
	names: string[] = [];
	async initialize() {}
	getCapabilities() {
		return { backend: "cpu" as const };
	}
	resize(w: number, h: number) {
		if (
			!Number.isInteger(w) ||
			!Number.isInteger(h) ||
			w < 1 ||
			h < 1 ||
			w * h > 160000
		)
			throw RangeError("Grid size");
		if (w === this.columns && h === this.rows) return;
		this.columns = w;
		this.rows = h;
		this.depth = new Float32Array(w * h);
		this.ids = new Uint32Array(w * h);
		this.glyphs = new Uint32Array(w * h);
	}
	dispose() {
		this.resize(1, 1);
		this.names = [];
	}
	async pick(x: number, y: number) {
		return x >= 0 && x < this.columns && y >= 0 && y < this.rows
			? (this.names[this.ids[y * this.columns + x] - 1] ?? null)
			: null;
	}
	async captureFrame() {
		return {
			columns: this.columns,
			rows: this.rows,
			glyphIndices: this.glyphs.slice(),
			sceneRevision: this.revision,
		};
	}
	render(
		scene: ReturnType<Scene["snapshot"]>,
		camera: Camera,
		s: RenderSettings,
	) {
		const { columns: w, rows: h } = s;
		this.resize(w, h);
		this.ids.fill(0);
		this.depth.fill(1);
		this.glyphs.fill(0);
		this.names = [];
		this.revision++;
		const vp = cameraMatrix(camera, (w * s.cellAspect) / h);
		const screen = ([x, y, z, t, i, j, k]: Vertex) => [
			((1 + x / t) * w) / 2,
			((1 - y / t) * h) / 2,
			z / t,
			i / t,
			j / t,
			k / t,
		];
		for (const { id, world, mesh } of scene) {
			if (!mesh) continue;
			const key = this.names.push(id),
				m = mul(vp, world),
				nm = transpose(inverse(world));
			const { positions: p, normals: n, indices: f } = mesh;
			const verts: Vertex[] = [];
			for (let i = 0; i < p.length; i += 3)
				verts.push([
					...apply(m, [p[i], p[i + 1], p[i + 2], 1]),
					...apply(nm, [n[i], n[i + 1], n[i + 2], 0]).slice(0, 3),
				]);
			for (let i = 0; i < f.length; i += 3) {
				const poly = clip([verts[f[i]], verts[f[i + 1]], verts[f[i + 2]]]).map(
					screen,
				);
				for (let j = 2; j < poly.length; j++)
					this.fill(poly[0], poly[j - 1], poly[j], s, key, !!mesh.twoSided);
			}
		}
	}
	private fill(
		a: Vertex,
		b: Vertex,
		c: Vertex,
		s: RenderSettings,
		key: number,
		both: boolean,
	) {
		const area = edge(a, b, c[0], c[1]);
		if (!area || (!both && area > 0)) return;
		if (area < 0) [b, c] = [c, b];
		const size = Math.abs(area),
			ab = inclusive(a, b),
			bc = inclusive(b, c),
			ca = inclusive(c, a);
		const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)),
			x1 = Math.min(this.columns - 1, Math.max(a[0], b[0], c[0]) - 0.5);
		const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)),
			y1 = Math.min(this.rows - 1, Math.max(a[1], b[1], c[1]) - 0.5);
		const [lx, ly, lz] = s.lightDirection,
			L = Math.hypot(lx, ly, lz) || 1;
		for (let y = y0; y <= y1; y++)
			for (let x = x0; x <= x1; x++) {
				const u = edge(b, c, x + 0.5, y + 0.5),
					v = edge(c, a, x + 0.5, y + 0.5),
					w = edge(a, b, x + 0.5, y + 0.5);
				if (
					u < 0 ||
					v < 0 ||
					w < 0 ||
					(!u && !bc) ||
					(!v && !ca) ||
					(!w && !ab)
				)
					continue;
				const z = Math.fround((u * a[2] + v * b[2] + w * c[2]) / size),
					i = y * this.columns + x;
				if (z >= this.depth[i]) continue;
				// Renormalization cancels the shared perspective denominator.
				const nx = u * a[3] + v * b[3] + w * c[3],
					ny = u * a[4] + v * b[4] + w * c[4],
					nz = u * a[5] + v * b[5] + w * c[5];
				const dot =
					((area > 0 ? -1 : 1) * (nx * lx + ny * ly + nz * lz)) /
					(L * Math.hypot(nx, ny, nz) || 1);
				const light = Math.min(1, s.ambient + s.diffuse * Math.max(0, dot));
				const tone =
					Math.max(0, Math.min(1, (light - 0.5) * s.contrast + 0.5)) **
					(1 / s.gamma);
				this.depth[i] = z;
				this.ids[i] = key;
				this.glyphs[i] = Math.floor(
					(s.invert ? 1 - tone : tone) * (s.glyphs.length - 1),
				);
			}
	}
}
