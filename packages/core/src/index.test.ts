import { expect, test } from "vitest";
import {
	apply,
	cameraMatrix,
	identity,
	initial,
	inverse,
	mul,
	Scene,
	transpose,
	trs,
} from "./index";
test("quaternion rotates after scaling", () => {
	const m = trs({
		translation: [1, 2, 3],
		rotation: [0, 0, 1, 1],
		scale: [2, 3, 4],
	});
	expect(apply(m, [1, 0, 0, 1])[1]).toBeCloseTo(4);
	expect(transpose(transpose(m))).toEqual(m);
	mul(inverse(m), m).forEach((v, i) => {
		expect(v).toBeCloseTo(Number(i % 5 === 0));
	});
	expect(() => inverse(new Float64Array(16))).toThrow();
});
for (const projection of ["perspective", "orthographic"] as const)
	test(projection, () => {
		const m = cameraMatrix(
			{
				...initial,
				projection,
				azimuth: 0,
				elevation: 0,
				distance: 1,
				near: 1,
				far: 10,
			},
			2,
		);
		for (const z of [0, -9]) {
			const v = apply(m, [0, 0, z, 1]);
			expect(v[2] / v[3]).toBeCloseTo(z === 0 ? 0 : 1);
		}
		expect(() => cameraMatrix(initial, 0)).toThrow();
	});
test("parent scaling and invalid registry references", () => {
	const s = new Scene();
	s.add("a", { ...identity(), scale: [2, 2, 2] });
	s.add("b", { ...identity(), translation: [1, 0, 0] }, "a");
	expect(s.world("b")[12]).toBe(2);
	expect(() => s.add("b", identity())).toThrow();
	expect(() => s.add("c", identity(), "missing")).toThrow();
	expect(() =>
		s.register("mesh", {
			positions: new Float32Array(3),
			normals: new Float32Array(3),
			indices: new Uint32Array([0, 1, 2]),
		}),
	).toThrow();
});
