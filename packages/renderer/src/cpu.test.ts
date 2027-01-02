import { expect, test } from "vitest";
import { geometry, shapes, initial, identity, trs } from "@glyphnary/core";
import { clip, CPU } from "./index";
const settings = {
	columns: 120,
	rows: 80,
	cellAspect: 0.6,
	ambient: 0.25,
	diffuse: 0.75,
	lightDirection: [1, 1, 1],
	foreground: "",
	background: "",
	mode: "solid",
	gamma: 1,
	contrast: 1,
	invert: false,
	glyphs: Array.from(" .:-=+*#%@"),
} as const;
const camera = { ...initial, distance: 5 };
for (const id of shapes)
	test(id, () => {
		const mesh = geometry(id),
			cpu = new CPU();
		cpu.render([{ id, world: trs(identity()), mesh }], camera, settings);
		expect(cpu.ids.filter(Boolean).length).toBeGreaterThan(100);
		expect(mesh.indices.every((i) => i < mesh.positions.length / 3)).toBe(true);
		expect(cpu.depth.every((d) => d >= 0 && d <= 1)).toBe(true);
	});
test("clip against each plane", () => {
	for (const v of [
		[-2, 0, 0.5, 1],
		[2, 0, 0.5, 1],
		[0, -2, 0.5, 1],
		[0, 2, 0.5, 1],
		[0, 0, -1, 1],
		[0, 0, 2, 1],
	]) {
		const poly = clip([v, [0, 0, 0.5, 1], [0.4, 0.1, 0.5, 1]]);
		expect(poly.length).toBe(4);
		expect(
			poly.every(
				([x, y, z]) => Math.abs(x) <= 1 && Math.abs(y) <= 1 && z >= 0 && z <= 1,
			),
		).toBe(true);
	}
});
test("nearest cube wins in both orders and captures remain stable", async () => {
	const cpu = new CPU(),
		mesh = geometry("Cube");
	const objects = [0, 1].map((z) => ({
		id: String(z),
		mesh,
		world: trs({ ...identity(), translation: [0, 0, z] }),
	}));
	for (const scene of [objects, objects.slice().reverse()]) {
		cpu.render(scene, { ...camera, azimuth: 0, elevation: 0 }, settings);
		expect(await cpu.pick(60, 40)).toBe("1");
		const frame = await cpu.captureFrame();
		cpu.render([], camera, settings);
		expect(frame.glyphIndices[4860]).toBeGreaterThan(0);
	}
});
test("two triangles cover square without seams", () => {
	const cpu = new CPU();
	cpu.render(
		[{ id: "cube", mesh: geometry("Cube"), world: trs(identity()) }],
		{
			...camera,
			projection: "orthographic",
			orthoHeight: 4,
			elevation: 0,
			azimuth: 0,
		},
		{ ...settings, columns: 80, cellAspect: 1 },
	);
	expect(cpu.ids.filter(Boolean)).toHaveLength(1600);
});
