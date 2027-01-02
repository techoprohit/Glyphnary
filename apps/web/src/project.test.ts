import { test, expect } from "vitest";
import { initial } from "@glyphnary/core";
import { example, unpack, pack, flatten, descendants } from "./project";
const view = {
	mode: "solid",
	camera: initial,
	angle: 25,
	style: {
		manual: false,
		density: 100,
		rows: 60,
		columns: 120,
		ink: "#ffffff",
		paper: "#000000",
		contrast: 1,
		gamma: 1,
		invert: false,
		ramp: " .#",
	},
};
test("relative transforms and inherited visibility", () => {
	const [a, b] = example();
	b.parent = a.id;
	a.visible = false;
	const rows = flatten([b, a]);
	expect(rows[1].world[12]).toBeCloseTo(0);
	expect(rows[1].shown).toBe(false);
	expect(descendants([a, b], [a.id]).has(b.id)).toBe(true);
	a.parent = b.id;
	expect(() => flatten([a, b])).toThrow();
});
test("round trip shares assets and rejects corrupt projects", () => {
	const [a, b] = example();
	b.meshes = a.meshes;
	const saved = { ...view, ...pack([a, b]) };
	expect(saved.assets).toHaveLength(1);
	const out = unpack(JSON.parse(JSON.stringify(saved)));
	expect(out.items).toEqual([a, b]);
	expect(out.items[0].meshes).toBe(out.items[1].meshes);
	expect(() => unpack({ ...saved, schemaVersion: 2 })).toThrow();
	saved.assets[0][0].i = "AAAA";
	expect(() => unpack(saved)).toThrow();
});
import { defaults, generate } from "@glyphnary/terrain";
test("project preserves editable terrain, height shading and mesh", () => {
	const [node] = example();
	node.terrain = { ...defaults, resolution: 12, seed: "north" };
	node.meshes = [generate(node.terrain)];
	const data = { ...view, ...pack([node]) };
	expect(unpack(JSON.parse(JSON.stringify(data))).items[0]).toEqual(node);
	expect(() =>
		unpack({
			...data,
			nodes: [{ ...data.nodes[0], terrain: { ...defaults, resolution: 999 } }],
		}),
	).toThrow();
});
