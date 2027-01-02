import { valid, type Terrain } from "@glyphnary/terrain";
import {
	identity,
	mul,
	trs,
	geometry,
	type MeshData,
	type Mat4,
} from "@glyphnary/core";
import { z } from "zod";
import { parseRamp } from "./appearance";
const scalar = z.number().min(-10000).max(10000);
const vec = z.tuple([scalar, scalar, scalar]);
const positive = z.number().min(0.01).max(100);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const key = z.string().min(1).max(100);
const object = z.object({
	id: key,
	name: z.string().trim().min(1).max(255),
	parent: key.nullable(),
	visible: z.boolean(),
	position: vec,
	rotation: vec,
	scale: z.tuple([positive, positive, positive]),
	terrain: z.custom<Terrain>(valid).optional(),
	asset: z.int().nonnegative(),
});
const schema = z.object({
	schemaVersion: z.literal(1),
	nodes: z.array(object).max(200),
	mode: z.enum(["solid", "wireframe", "point"]),
	angle: z.number().min(-180).max(180),
	style: z.object({
		density: z.int().min(40).max(200),
		manual: z.boolean(),
		columns: z.int().min(10).max(800),
		rows: z.int().min(10).max(200),
		ink: color,
		paper: color,
		contrast: z.number().min(0.25).max(2.5),
		gamma: z.number().min(0.25).max(2.5),
		invert: z.boolean(),
		ramp: z
			.string()
			.max(512)
			.refine((s) => !!parseRamp(s)),
	}),
	camera: z
		.object({
			azimuth: z.number(),
			elevation: z.number().min(-1.56).max(1.56),
			distance: z.number().positive().max(1000),
			target: vec,
			near: z.number().positive(),
			far: z.number().positive(),
			fovY: z.number().gt(0).lt(Math.PI),
			orthoHeight: z.number().positive(),
			projection: z.enum(["perspective", "orthographic"]),
		})
		.refine((c) => c.far > c.near),
});
export type Item = Omit<z.infer<typeof object>, "asset"> & {
	meshes: MeshData[];
};
export type Field = "position" | "rotation" | "scale";
export function item(name: string, meshes: MeshData[], x = 0): Item {
	return {
		id: crypto.randomUUID(),
		name: name.trim().slice(0, 255) || "Model",
		meshes,
		parent: null,
		visible: true,
		position: [x, 0, 0],
		rotation: [0, 0, 0],
		scale: [1, 1, 1],
	};
}
export function example() {
	return [
		item("Cube", [geometry("Cube")], -1.15),
		item("Sphere", [geometry("Sphere")], 1.15),
	];
}
export function descendants(nodes: Item[], ids: string[]) {
	const set = new Set(ids);
	for (let i = 0; i < nodes.length; i++) {
		const before = set.size;
		for (const n of nodes) if (n.parent && set.has(n.parent)) set.add(n.id);
		if (set.size === before) break;
	}
	return set;
}
export function local(n: Item) {
	let m = trs({ ...identity(), translation: n.position });
	for (const axis of [2, 1, 0]) {
		const t = (n.rotation[axis] * Math.PI) / 360,
			q: [number, number, number, number] = [0, 0, 0, Math.cos(t)];
		q[axis] = Math.sin(t);
		m = mul(m, trs({ ...identity(), rotation: q }));
	}
	return mul(m, trs({ ...identity(), scale: n.scale }));
}
export function flatten(nodes: Item[]) {
	const result: {
		node: Item;
		depth: number;
		world: Mat4;
		shown: boolean;
		parentWorld: Mat4;
	}[] = [];
	function visit(
		parent: string | null,
		parentWorld: Mat4,
		depth: number,
		visible: boolean,
	) {
		for (const node of nodes)
			if (node.parent === parent) {
				const world = mul(parentWorld, local(node)),
					shown = visible && node.visible;
				if (depth > 20 || !world.every(Number.isFinite))
					throw Error("Hierarchy too deep");
				result.push({ node, depth, world, shown, parentWorld });
				visit(node.id, world, depth + 1, shown);
			}
	}
	if (new Set(nodes.map((n) => n.id)).size !== nodes.length)
		throw Error("Duplicate object ID");
	visit(null, trs(identity()), 0, true);
	if (result.length !== nodes.length) throw Error("Invalid parent or cycle");
	return result;
}
export function check(nodes: Item[]) {
	let count = 0,
		tri = 0;
	for (const n of nodes)
		for (const m of n.meshes) {
			count++;
			tri += m.indices.length / 3;
		}
	if (count > 200 || tri > 500000)
		throw Error("Scene limit: 200 meshes or 500k triangles");
	flatten(nodes);
}
function encode(a: Float32Array | Uint32Array) {
	const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
	let data = "";
	for (let i = 0; i < bytes.length; i += 16384)
		data += String.fromCharCode(...bytes.subarray(i, i + 16384));
	return btoa(data);
}
export function pack(nodes: Item[]) {
	const assets = [...new Set(nodes.map((n) => n.meshes))];
	return {
		schemaVersion: 1,
		nodes: nodes.map(({ meshes, ...n }) => ({
			...n,
			asset: assets.indexOf(meshes),
		})),
		assets: assets.map((group) =>
			group.map((m) => ({
				p: encode(m.positions),
				n: encode(m.normals),
				i: encode(m.indices),
				both: !!m.twoSided,
			})),
		),
	};
}
const encoded = z.object({
	p: z.string(),
	n: z.string(),
	i: z.string(),
	both: z.boolean(),
});
export function unpack(input: unknown) {
	const { assets, nodes, ...settings } = schema
		.extend({ assets: z.array(z.array(encoded).min(1).max(200)).max(200) })
		.parse(input);
	let budget = 128 * 1024 * 1024;
	function bytes(s: string) {
		if (s.length > (budget * 4) / 3 + 4) throw Error("Mesh data too large");
		const raw = atob(s);
		budget -= raw.length;
		if (budget < 0 || !raw.length || raw.length % 12)
			throw Error("Invalid mesh data");
		return Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
	}
	const groups: MeshData[][] = assets.map((group) =>
		group.map((m) => {
			const positions = new Float32Array(bytes(m.p)),
				normals = new Float32Array(bytes(m.n)),
				indices = new Uint32Array(bytes(m.i));
			if (
				positions.length !== normals.length ||
				!positions.every(Number.isFinite) ||
				!normals.every(Number.isFinite) ||
				indices.length > 750000 ||
				!indices.every((i) => i < positions.length / 3)
			)
				throw Error("Invalid mesh");
			return { positions, normals, indices, twoSided: m.both };
		}),
	);
	const items = nodes.map(({ asset, ...n }) => {
		if (!groups[asset]) throw Error("Missing mesh");
		if (n.terrain) {
			const mesh = groups[asset][0];
			if (
				groups[asset].length !== 1 ||
				mesh.positions.length !== 3 * (n.terrain.resolution + 1) ** 2 ||
				mesh.indices.length !== 6 * n.terrain.resolution ** 2
			)
				throw Error("Mismatched terrain data");
			mesh.heightShading = n.terrain.shading;
		}
		return { ...n, meshes: groups[asset] };
	});
	check(items);
	return { ...settings, items };
}
