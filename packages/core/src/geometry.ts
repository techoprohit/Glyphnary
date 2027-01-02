import type { MeshData, Vec3 } from "./index";
export const shapes = [
	"Cube",
	"Sphere",
	"Torus",
	"Cylinder",
	"Cone",
	"Plane",
] as const;
export type Shape = (typeof shapes)[number];
export function geometry(shape: Shape, segments = 32, rings = 16): MeshData {
	if (
		![segments, rings].every((x) => Number.isInteger(x) && x >= 3 && x <= 128)
	)
		throw RangeError("Invalid subdivisions");
	const p: number[] = [],
		n: number[] = [],
		indices: number[] = [];
	function vertex(pos: Vec3, normal: Vec3) {
		p.push(...pos);
		n.push(...normal);
		return p.length / 3 - 1;
	}
	function triangle(a: number, b: number, c: number) {
		const delta = (i: number) =>
			[0, 1, 2].map((k) => p[i * 3 + k] - p[a * 3 + k]);
		const [x, y, z] = delta(b),
			[u, v, w] = delta(c);
		const cross = [y * w - z * v, z * u - x * w, x * v - y * u];
		if (Math.hypot(...cross) < 1e-10) return;
		const outward = cross.reduce((s, x, i) => s + x * n[a * 3 + i], 0) > 0;
		indices.push(a, outward ? b : c, outward ? c : b);
	}
	if (shape === "Cube" || shape === "Plane") {
		for (let axis = 0; axis < 3; axis++)
			for (const sign of [-1, 1]) {
				if (shape === "Plane" && (axis !== 1 || sign < 0)) continue;
				const start = p.length / 3;
				for (const i of [-1, 1])
					for (const j of [-1, 1]) {
						const pos: [number, number, number] = [0, 0, 0],
							normal: [number, number, number] = [0, 0, 0];
						normal[axis] = sign;
						pos[axis] = shape === "Plane" ? 0 : sign;
						pos[(axis + 1) % 3] = i;
						pos[(axis + 2) % 3] = j;
						vertex(pos, normal);
					}
				triangle(start, start + 1, start + 2);
				triangle(start + 2, start + 1, start + 3);
			}
	} else {
		// Revolve a meridian around Y. Separate caps keep rim normals sharp.
		function ring(r: number, y: number, nr: number, ny: number) {
			const start = p.length / 3;
			for (let i = 0; i < segments; i++) {
				const t = (i * 2 * Math.PI) / segments,
					x = Math.cos(t),
					z = Math.sin(t);
				vertex([r * x, y, r * z], [nr * x, ny, nr * z]);
			}
			return start;
		}
		function join(a: number, b: number) {
			for (let i = 0; i < segments; i++) {
				const j = (i + 1) % segments;
				triangle(a + i, a + j, b + i);
				triangle(b + i, b + j, a + j);
			}
		}
		if (shape === "Sphere" || shape === "Torus") {
			const torus = shape === "Torus";
			for (let j = 0; j <= rings; j++) {
				const t = torus
					? (2 * Math.PI * j) / rings
					: Math.PI * (j / rings - 0.5);
				const x = Math.cos(t),
					y = Math.sin(t);
				const base = ring(torus ? 1.2 + 0.4 * x : x, torus ? 0.4 * y : y, x, y);
				if (j) join(base - segments, base);
			}
		} else {
			const cone = shape === "Cone",
				s = cone ? 1 / Math.sqrt(5) : 0;
			join(
				ring(1, -1, cone ? 2 * s : 1, s),
				ring(cone ? 0 : 1, 1, cone ? 2 * s : 1, s),
			);
			for (const y of cone ? [-1] : [-1, 1])
				join(ring(1, y, 0, y), ring(0, y, 0, y));
		}
	}
	return {
		positions: new Float32Array(p),
		normals: new Float32Array(n),
		indices: new Uint32Array(indices),
		twoSided: shape === "Plane",
	};
}
