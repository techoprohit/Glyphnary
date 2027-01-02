import type { MeshData } from "@glyphnary/core";
export const ranges = {
	size: [2, 40, 1],
	resolution: [8, 256, 1],
	amplitude: [0, 12, 0.1],
	frequency: [0.01, 1, 0.01],
	octaves: [1, 8, 1],
	persistence: [0, 1, 0.05],
	lacunarity: [1, 4, 0.1],
	shading: [0, 1, 0.05],
} as const;
export type Terrain = { version: 1; seed: string } & Record<
	keyof typeof ranges,
	number
>;
export const defaults: Terrain = {
	version: 1,
	seed: "glyphnary",
	size: 20,
	resolution: 64,
	amplitude: 3,
	frequency: 0.1,
	octaves: 4,
	persistence: 0.5,
	lacunarity: 2,
	shading: 0.45,
};
export function valid(value: unknown): value is Terrain {
	if (!value || typeof value !== "object") return false;
	const t = value as Terrain;
	return (
		t.version === 1 &&
		typeof t.seed === "string" &&
		t.seed.length > 0 &&
		t.seed.length <= 64 &&
		Object.entries(ranges).every(([key, [min, max, step]]) => {
			const n = t[key as keyof typeof ranges];
			return (
				Number.isFinite(n) &&
				n >= min &&
				n <= max &&
				(step !== 1 || Number.isInteger(n))
			);
		})
	);
}
// Seeded 2-D Perlin gradient noise with a shuffled lattice.
function perlin(seed: string) {
	let state = 2166136261;
	for (let i = 0; i < seed.length; i++)
		state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
	const perm = Uint8Array.from({ length: 256 }, (_, i) => i);
	for (let i = 255; i > 0; i--) {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		const j = Math.floor((state / 4294967296) * (i + 1));
		[perm[i], perm[j]] = [perm[j], perm[i]];
	}
	const fade = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
	const mix = (a: number, b: number, t: number) => a + (b - a) * t;
	function dot(x: number, y: number, u: number, v: number) {
		const g = perm[(perm[x & 255] + y) & 255] & 7;
		const a = g & 1 ? -u : u,
			b = g & 2 ? -v : v;
		return g & 4
			? (a + b) * Math.SQRT1_2
			: g === 0
				? u
				: g === 1
					? -u
					: g === 2
						? v
						: -v;
	}
	return (x: number, y: number) => {
		const i = Math.floor(x),
			j = Math.floor(y),
			u = x - i,
			v = y - j,
			t = fade(u);
		return mix(
			mix(dot(i, j, u, v), dot(i + 1, j, u - 1, v), t),
			mix(dot(i, j + 1, u, v - 1), dot(i + 1, j + 1, u - 1, v - 1), t),
			fade(v),
		);
	};
}
export function generate(t: Terrain): MeshData {
	if (!valid(t)) throw RangeError("Invalid terrain settings");
	const n = t.resolution,
		stride = n + 1,
		step = t.size / n,
		noise = perlin(t.seed);
	const positions = new Float32Array(stride * stride * 3),
		normals = new Float32Array(positions.length),
		indices = new Uint32Array(n * n * 6);
	let cursor = 0;
	for (let j = 0; j <= n; j++)
		for (let i = 0; i <= n; i++) {
			const k = j * stride + i,
				x = (i - n / 2) * step,
				z = (j - n / 2) * step;
			let sum = 0,
				weight = 1,
				total = 0,
				f = t.frequency;
			for (let l = 0; l < t.octaves; l++) {
				sum += weight * noise(x * f + 17.37, z * f + 9.81);
				total += weight;
				weight *= t.persistence;
				f *= t.lacunarity;
			}
			positions.set([x, (t.amplitude * sum) / total, z], 3 * k);
			if (i < n && j < n) {
				indices.set(
					[k, k + stride, k + 1, k + 1, k + stride, k + stride + 1],
					cursor,
				);
				cursor += 6;
			}
		}
	const height = (i: number, j: number) => positions[3 * (j * stride + i) + 1];
	for (let j = 0; j <= n; j++)
		for (let i = 0; i <= n; i++) {
			const l = Math.max(i - 1, 0),
				r = Math.min(i + 1, n),
				b = Math.max(j - 1, 0),
				a = Math.min(j + 1, n);
			const x = (height(l, j) - height(r, j)) / ((r - l) * step),
				z = (height(i, b) - height(i, a)) / ((a - b) * step);
			const len = Math.hypot(x, 1, z);
			normals.set([x / len, 1 / len, z / len], 3 * (j * stride + i));
		}
	return {
		positions,
		normals,
		indices,
		twoSided: true,
		heightShading: t.shading,
	};
}
