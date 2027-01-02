import { test, expect } from "vitest";
import { parseRamp } from "./appearance";
test("retain spaces and graphemes", () => {
	expect(parseRamp(" Á ")).toEqual([" ", "Á", " "]);
	expect(parseRamp("#")).toEqual(["#"]);
});
test("reject invisible, oversized or multiline sets", () => {
	for (const value of ["", " ", "a\nb", "x".repeat(129)])
		expect(parseRamp(value)).toBeNull();
});
