// Run from the Vite development console. No test code enters the editor bundle.
import { geometry, shapes, identity, trs, initial } from "@glyphnary/core";
import { CPU, WebGPU } from "@glyphnary/renderer";
export async function checkGPU() {
	const canvas = document.createElement("canvas");
	const cpu = new CPU(),
		errors: string[] = [],
		gpu = new WebGPU(canvas, (error) => {
			errors.push(error);
		});
	const results = [];
	try {
		await gpu.initialize();
		for (const mode of ["solid", "wireframe", "point"] as const) {
			for (const id of shapes) {
				const settings = {
					columns: 121,
					rows: 79,
					cellAspect: 0.6,
					ambient: 0.25,
					diffuse: 0.75,
					lightDirection: [1, 1, 1],
					foreground: "#ffffff",
					background: "#000000",
					mode,
					gamma: 1,
					contrast: 1,
					invert: false,
					glyphs: Array.from(" .:-=+*#%@"),
				} as const;
				const scene = [{ id, world: trs(identity()), mesh: geometry(id) }],
					camera = { ...initial, distance: 5 };
				cpu.render(scene, camera, settings);
				gpu.render(scene, camera, settings);
				const { ids, glyphIndices } = await gpu.captureFrame();
				const first = ids.findIndex(Boolean);
				if (
					first < 0 ||
					(await gpu.pick(first % 121, Math.floor(first / 121))) !== id
				)
					throw Error(`Missing geometry or incorrect pick: ${id}`);
				let coverage = 0,
					tone = 0;
				for (let i = 0; i < ids.length; i++) {
					if (ids[i] !== cpu.ids[i]) {
						coverage++;
						const other = ids[i] ? cpu.ids : ids;
						if (
							![-121, 0, 121].some((row) =>
								[-1, 0, 1].some((col) => other[i + row + col]),
							)
						)
							throw Error(`Coverage moved over one cell on ${id} in ${mode}`);
					} else if (ids[i] && glyphIndices[i] !== cpu.glyphs[i]) tone++;
				}
				results.push({ mode, id, coverage, tone });
				if (mode === "solid" && (coverage + tone) / ids.length > 0.002)
					throw Error(JSON.stringify(results.at(-1)));
			}
		}
		const cube = geometry("Cube");
		const camera = { ...initial, azimuth: 0, elevation: 0, distance: 6 };
		const scene = [1, -1].map((z) => ({
			id: String(z),
			world: trs({ ...identity(), translation: [0, 0, z] }),
			mesh: cube,
		}));
		const settings = {
			columns: 101,
			rows: 71,
			cellAspect: 0.6,
			ambient: 0.2,
			diffuse: 0.8,
			lightDirection: [0, 0, 1],
			foreground: "#ffffff",
			background: "#000000",
			mode: "solid",
			gamma: 1,
			contrast: 1,
			invert: true,
			glyphs: ["#", "."],
		} as const;
		for (let i = 0; i < 2; i++) {
			gpu.render(scene.reverse(), camera, settings);
			if ((await gpu.pick(50, 35)) !== "1") throw Error("Depth order failed");
		}
		if (errors.length) throw Error(errors.join("\n"));
		return results;
	} finally {
		cpu.dispose();
		gpu.dispose();
	}
}
