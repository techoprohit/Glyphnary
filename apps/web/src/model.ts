import {
	Box3,
	BufferGeometry,
	Float32BufferAttribute,
	Mesh,
	Vector3,
	LoadingManager,
	type Object3D,
} from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import earcut from "earcut";
import type { MeshData } from "@glyphnary/core";
function requireValid(
	ok: unknown,
	message = "Invalid or unsupported model",
): asserts ok {
	if (!ok) throw Error(message);
}
export function obj(text: string) {
	const vertices: Vector3[] = [],
		indices: number[] = [];
	for (const line of text.split(/\r?\n/)) {
		const [op, ...parts] = line.split("#")[0].trim().split(/\s+/);
		if (op === "v") {
			requireValid(
				vertices.length < 750000 &&
					parts.length >= 3 &&
					parts.slice(0, 3).every((x) => Number.isFinite(+x)),
			);
			vertices.push(new Vector3(+parts[0], +parts[1], +parts[2]));
		}
		if (op !== "f") continue;
		requireValid(
			parts.length >= 3 &&
				parts.length <= 4096 &&
				indices.length + 3 * (parts.length - 2) <= 750000,
			"Invalid face or triangle limit exceeded",
		);
		const face = parts.map((x) => {
			const n = Number(x.split("/")[0]),
				i = n < 0 ? vertices.length + n : n - 1;
			requireValid(
				Number.isInteger(i) && vertices[i],
				"Invalid OBJ vertex index",
			);
			return i;
		});
		if (face.length === 3) {
			indices.push(...face);
			continue;
		}
		const normal = new Vector3();
		face.forEach((v, i) => {
			normal.add(
				new Vector3().crossVectors(
					vertices[v],
					vertices[face[(i + 1) % face.length]],
				),
			);
		});
		const axis = normal.toArray().map(Math.abs),
			drop = axis.indexOf(Math.max(...axis));
		const uv = face.flatMap((i) =>
			vertices[i].toArray().filter((_, j) => j !== drop),
		);
		const tri = earcut(uv);
		requireValid(
			tri.length === 3 * (face.length - 2),
			"Cannot triangulate this OBJ face",
		);
		if (normal.getComponent(drop) * (drop === 1 ? -1 : 1) < 0) tri.reverse();
		indices.push(...tri.map((i) => face[i]));
	}
	requireValid(indices.length, "OBJ has no faces");
	const mesh = new BufferGeometry().setFromPoints(vertices).setIndex(indices);
	return new Mesh(mesh);
}
async function gltf(data: ArrayBuffer, files: File[], binary: boolean) {
	const view = new DataView(data),
		decoder = new TextDecoder();
	if (binary)
		requireValid(
			view.getUint32(0, true) === 0x46546c67 &&
				view.getUint32(4, true) === 2 &&
				view.getUint32(8, true) === data.byteLength &&
				view.getUint32(16, true) === 0x4e4f534a,
			"Invalid GLB header",
		);
	const end = binary ? 20 + view.getUint32(12, true) : data.byteLength;
	const json = JSON.parse(decoder.decode(data.slice(binary ? 20 : 0, end)));
	requireValid(
		json.asset?.version === "2.0" &&
			!json.extensionsRequired?.length &&
			!json.skins?.length &&
			!json.animations?.length,
		"Use uncompressed, static glTF 2.0",
	);
	let bytes = 0;
	for (const [i, b] of json.buffers.entries()) {
		bytes += b.byteLength;
		requireValid(
			Number.isSafeInteger(b.byteLength) &&
				b.byteLength > 0 &&
				bytes <= 52428800,
			"Invalid glTF buffer size",
		);
		if (!b.uri && binary && i === 0) {
			requireValid(
				view.getUint32(end + 4, true) === 0x004e4942 &&
					end + 8 + b.byteLength <= data.byteLength,
			);
			b.uri = URL.createObjectURL(new Blob([data.slice(end + 8)]));
		} else if (
			!/^data:application\/(octet-stream|gltf-buffer);base64,/i.test(b.uri)
		) {
			const path = decodeURIComponent(b.uri);
			requireValid(!/[:\\]|^\/|\.\./.test(path), "Remote buffers are blocked");
			const file = files.find((f) => f.name === path.split("/").pop());
			requireValid(file, "Select the matching .bin file alongside your .gltf");
			b.uri = URL.createObjectURL(file);
		}
	}
	for (const mesh of json.meshes)
		for (const p of mesh.primitives) {
			requireValid(
				(p.mode ?? 4) === 4 && !p.targets && !p.extensions,
				"Only static triangle primitives supported",
			);
			delete p.material;
		}
	for (const a of json.accessors)
		requireValid(
			!a.sparse &&
				Number.isSafeInteger(a.count) &&
				a.count > 0 &&
				a.count <= 750000,
			"Unsupported accessor or model too large",
		);
	for (const node of json.nodes)
		requireValid(!node.extensions, "Unsupported node extension");
	for (const b of json.bufferViews)
		requireValid(!b.extensions, "Compressed buffers unsupported");
	for (const key of [
		"images",
		"textures",
		"materials",
		"extensions",
		"extensionsUsed",
	])
		delete json[key];
	const manager = new LoadingManager();
	manager.setURLModifier((url) => {
		requireValid(/^(blob:|data:)/.test(url), "External request blocked");
		return url;
	});
	return (await new GLTFLoader(manager).parseAsync(json, "")).scene;
}
export async function load(
	files: File[],
): Promise<{ name: string; meshes: MeshData[] }> {
	requireValid(
		files.reduce((n, f) => n + f.size, 0) <= 52428800,
		"Select up to 50 MiB",
	);
	const models = files.filter((f) => /\.(obj|stl|glb|gltf)$/i.test(f.name));
	requireValid(models.length === 1, "Choose one OBJ, STL, glTF or GLB model");
	const file = models[0],
		data = await file.arrayBuffer();
	let root: Object3D;
	if (/\.obj$/i.test(file.name)) root = obj(new TextDecoder().decode(data));
	else if (/\.stl$/i.test(file.name)) {
		if (data.byteLength >= 84) {
			const count = new DataView(data).getUint32(80, true);
			requireValid(
				count <= 250000 ||
					/^\s*solid/i.test(new TextDecoder().decode(data.slice(0, 80))),
				"Invalid STL or too many faces",
			);
		}
		root = new Mesh(new STLLoader().parse(data));
	} else root = await gltf(data, files, /\.glb$/i.test(file.name));
	root.updateMatrixWorld(true);
	const meshes: MeshData[] = [],
		bounds = new Box3();
	let total = 0,
		vertexCount = 0;
	root.traverse((o) => {
		if (!(o instanceof Mesh)) return;
		const g: BufferGeometry = o.geometry,
			position = g.getAttribute("position"),
			count = g.index?.count ?? position.count;
		total += count;
		vertexCount += position.count;
		requireValid(vertexCount <= 1500000, "Too many vertices");
		requireValid(
			meshes.length < 200 &&
				position.itemSize === 3 &&
				position.count <= 750000 &&
				count > 0 &&
				count % 3 === 0 &&
				count <= 750000 &&
				total <= 1500000,
			"Invalid mesh or triangle budget exceeded",
		);
		const indices = Uint32Array.from(
			{ length: count },
			(_, i) => g.index?.getX(i) ?? i,
		);
		requireValid(
			indices.every((i) => i < position.count),
			"Invalid face indices",
		);
		if (o.matrixWorld.determinant() < 0)
			for (let i = 0; i < count; i += 3)
				[indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
		const xyz = new Float32Array(position.count * 3);
		const v = new Vector3();
		for (let i = 0; i < position.count; i++)
			v.fromBufferAttribute(position, i).toArray(xyz, i * 3);
		const copy = new BufferGeometry().setAttribute(
			"position",
			new Float32BufferAttribute(xyz, 3),
		);
		copy.setIndex(Array.from(indices));
		copy.applyMatrix4(o.matrixWorld);
		copy.computeVertexNormals();
		copy.computeBoundingBox();
		const positions = copy.getAttribute("position").array as Float32Array,
			normals = copy.getAttribute("normal").array as Float32Array;
		requireValid(
			positions.every(Number.isFinite) &&
				normals.every(Number.isFinite) &&
				normals.some((x) => x !== 0),
			"Invalid or degenerate mesh",
		);
		if (copy.boundingBox) bounds.union(copy.boundingBox);
		meshes.push({ positions, normals, indices, twoSided: true });
	});
	const center = bounds.getCenter(new Vector3()).toArray(),
		size = bounds.getSize(new Vector3()).length();
	requireValid(meshes.length && size > 0, "No visible triangle meshes");
	for (const m of meshes)
		m.positions.forEach((v, i) => {
			m.positions[i] = ((v - center[i % 3]) * 3) / size;
		});
	return { name: file.name, meshes };
}
