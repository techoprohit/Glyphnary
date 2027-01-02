import { expect, test } from "vitest";
import { CPU } from "@glyphnary/renderer";
import { obj, load } from "./model";
import { textGrid } from "./output";
test("OBJ negative indices triangulate a concave polygon", () => {
	const g = obj(
		"v 0 0 0\nv 2 0 0\nv 2 2 0\nv 1 1 0\nv 0 2 0\nf -5 -4 -3 -2 -1",
	);
	expect(g.geometry.index?.count).toBe(9);
});
test("bad face references fail before commit", () => {
	expect(() => obj("v 0 0 0\nf 1 2 3")).toThrow(/index/);
});
test("external glTF buffers rejected", async () => {
	const json = {
		asset: { version: "2.0" },
		buffers: [{ uri: "https://example.com/test.bin", byteLength: 12 }],
	};
	await expect(
		load([new File([JSON.stringify(json)], "bad.gltf")]),
	).rejects.toThrow(/Remote/);
});
test("preserve empty cells, spaces and zero-index glyphs", () => {
	const cpu = new CPU();
	cpu.resize(3, 2);
	cpu.ids.set([1, 1, 0, 0, 0, 0]);
	cpu.glyphs[1] = 1;
	expect(textGrid(cpu, ["0", "█"])).toBe("0█ \n   ");
});
