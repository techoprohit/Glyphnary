import { CPU } from "@glyphnary/renderer";
import { GIFEncoder } from "gifenc";
import { load } from "./model";
import { paint, textGrid, type Options, type Snapshot } from "./output";
async function generate(
	{ camera, settings: s, objects, grid, aspect }: Snapshot,
	{ size, format, seconds, fps }: Options,
) {
	const cpu = new CPU();
	if (grid) {
		cpu.resize(s.columns, s.rows);
		cpu.glyphs.set(grid.glyphIndices);
		cpu.ids.set(grid.ids);
	}
	if (format === "txt") {
		if (!grid) cpu.render(objects, camera, s);
		return new Blob([textGrid(cpu, s.glyphs)], {
			type: "text/plain;charset=utf-8",
		});
	}
	const ratio = (s.columns * s.cellAspect) / s.rows;
	const w = Math.max(1, Math.round(size * Math.min(1, ratio))),
		h = Math.max(1, Math.round(size * Math.min(1, 1 / ratio)));
	const count = format === "gif" ? seconds * fps : 1;
	if (
		w * h * count > 120000000 ||
		w * h > 16000000 ||
		size > (format === "gif" ? 1024 : 4096) ||
		count < 1 ||
		count > 300
	)
		throw Error("Reduce export size, duration or FPS");
	const canvas = new OffscreenCanvas(w, h),
		ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) throw Error("Canvas unavailable");
	const encoder = GIFEncoder();
	// Each visible pixel is a blend between two user-selected colors.
	const rgb = (hex: string) =>
		[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
	const bg = rgb(s.background),
		fg = rgb(s.foreground),
		delta = fg.map((x, i) => x - bg[i]);
	const axis = delta.reduce(
		(a, x, i) => (Math.abs(x) > Math.abs(delta[a]) ? i : a),
		0,
	);
	const palette = Array.from({ length: 256 }, (_, i) =>
		bg.map((v, k) => Math.round(v + (i * delta[k]) / 255)),
	);
	const pixels = new Uint8Array(w * h);
	for (let i = 0; i < count; i++) {
		if (!grid)
			cpu.render(
				objects,
				{ ...camera, azimuth: camera.azimuth + (2 * Math.PI * i) / count },
				s,
			);
		paint(ctx, cpu, s, w, h, aspect);
		if (format === "png") return canvas.convertToBlob({ type: "image/png" });
		const rgba = ctx.getImageData(0, 0, w, h).data;
		for (let j = 0; j < pixels.length; j++)
			pixels[j] = Math.max(
				0,
				Math.min(
					255,
					Math.round(
						((rgba[4 * j + axis] - bg[axis]) * 255) / (delta[axis] || 1),
					),
				),
			);
		const delay =
			10 * (Math.round(((i + 1) * 100) / fps) - Math.round((i * 100) / fps));
		encoder.writeFrame(pixels, w, h, { palette, delay, repeat: 0 });
		postMessage({ progress: (i + 1) / count });
	}
	encoder.finish();
	return new Blob([encoder.bytes()], { type: "image/gif" });
}
self.onmessage = async ({ data }) => {
	try {
		postMessage({ progress: 0 });
		if (data.files) postMessage({ model: await load(data.files) });
		else postMessage({ blob: await generate(data.snapshot, data.options) });
	} catch (e) {
		postMessage({
			error: e instanceof Error ? e.message : "Processing failed",
		});
	}
};
