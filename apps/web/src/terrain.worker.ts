import { generate, type Terrain } from "@glyphnary/terrain";
self.onmessage = ({ data }: MessageEvent<Terrain>) => {
	const mesh = generate(data);
	postMessage(mesh, {
		transfer: [mesh.positions.buffer, mesh.normals.buffer, mesh.indices.buffer],
	});
};
