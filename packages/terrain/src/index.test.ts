import { test, expect } from "vitest";
import { generate, defaults } from "./index";
const config = { ...defaults, resolution: 16 };
test("repeatable seeded elevations with positive and negative relief", () => {
	const a = generate(config),
		b = generate({ ...config }),
		c = generate({ ...config, seed: "ridge" });
	expect(a.positions).toEqual(b.positions);
	expect(a.positions).not.toEqual(c.positions);
	const y = a.positions.filter((_, i) => i % 3 === 1);
	expect(Math.min(...y)).toBeLessThan(0);
	expect(Math.max(...y)).toBeGreaterThan(0);
});
test("grid topology and upward normals including boundaries", () => {
	const { positions: p, indices: f, normals: n } = generate(config);
	expect(p.length).toBe(17 * 17 * 3);
	expect(f.length).toBe(6 * 16 * 16);
	expect(f.every((i) => i < 289)).toBe(true);
	for (let i = 0; i < n.length; i += 3) {
		expect(n[i + 1]).toBeGreaterThan(0);
		expect(Math.hypot(n[i], n[i + 1], n[i + 2])).toBeCloseTo(1, 5);
	}
});
test("flat and invalid parameters", () => {
	expect(
		generate({ ...config, amplitude: 0 }).normals.every(
			(v, i) => v === Number(i % 3 === 1),
		),
	).toBe(true);
	for (const resolution of [0, 257, 5.5, Infinity])
		expect(() => generate({ ...config, resolution })).toThrow();
});
