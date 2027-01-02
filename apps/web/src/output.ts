import type { Camera, Scene, RenderSettings } from "@glyphnary/core";
import type { CPU } from "@glyphnary/renderer";
type Grid = { ids: Uint32Array; glyphIndices: Uint32Array };
export type Snapshot = {
	capture?: () => Promise<Grid>;
	grid?: Grid;
	camera: Camera;
	settings: RenderSettings;
	objects: ReturnType<Scene["snapshot"]>;
	aspect: number;
};
export type Options = {
	format: "png" | "txt" | "gif";
	size: number;
	seconds: number;
	fps: number;
};
export function textGrid(cpu: CPU, ramp: readonly string[]) {
	const lines: string[] = [];
	for (let y = 0; y < cpu.rows; y++) {
		let row = "";
		for (let x = 0; x < cpu.columns; x++) {
			const i = y * cpu.columns + x;
			row += cpu.ids[i] ? ramp[cpu.glyphs[i]] : " ";
		}
		lines.push(row);
	}
	return lines.join("\n");
}
export function paint(
	ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
	cpu: CPU,
	s: RenderSettings,
	w: number,
	h: number,
	aspect: number,
) {
	const { columns: cols, rows, glyphs: ramp } = s;
	ctx.fillStyle = s.background;
	ctx.fillRect(0, 0, w, h);
	ctx.font = `bold ${Math.min(h / rows, w / cols / aspect)}px monospace`;
	ctx.textBaseline = "middle";
	ctx.textAlign = "center";
	ctx.fillStyle = s.foreground;
	for (let i = 0; i < cpu.ids.length; i++)
		if (cpu.ids[i]) {
			const g = cpu.glyphs[i];
			ctx.globalAlpha =
				ramp.length === 1 ? 1 : 0.55 + (0.45 * g) / (ramp.length - 1);
			ctx.fillText(
				ramp[g],
				(((i % cols) + 0.5) * w) / cols,
				((Math.floor(i / cols) + 0.5) * h) / rows,
			);
		}
	ctx.globalAlpha = 1;
}
