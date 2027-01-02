declare module "gifenc" {
	export function GIFEncoder(): {
		writeFrame(
			frame: Uint8Array,
			w: number,
			h: number,
			options: { palette: number[][]; delay: number; repeat: number },
		): void;
		finish(): void;
		bytes(): Uint8Array<ArrayBuffer>;
	};
}
