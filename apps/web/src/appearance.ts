export const ramps = {
	Classic: " .:-=+*#%@",
	Blocks: " ░▒▓█",
	Binary: "01",
	Dots: " .:oO@",
	Dense: " .,:;irsXA253hMHGS#9B&@",
};
export function parseRamp(text: string) {
	const chars =
		typeof Intl.Segmenter === "function"
			? Array.from(
					new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(
						text,
					),
					(x) => x.segment,
				)
			: Array.from(text);
	if (
		!text.trim() ||
		chars.length > 128 ||
		chars.some(
			(c) => /[\p{C}\p{Extended_Pictographic}]/u.test(c) || /^\p{M}/u.test(c),
		)
	)
		return null;
	return chars;
}
