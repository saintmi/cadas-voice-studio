import { describe, expect, it } from "vitest";
import { splitTranscript } from "../lib/text";

describe("splitTranscript", () => {
  it("preserves source words and their order over chunks", () => {
    const source = "Paragraf satu.\n\nParagraf dua.\nParagraf tiga.";
    expect(splitTranscript(source, 20).join(" ").replace(/\s+/g, " ")).toBe("Paragraf satu. Paragraf dua. Paragraf tiga.");
  });
  it("returns no chunks for whitespace only", () => {
    expect(splitTranscript("  \n ")).toEqual([]);
  });
  it("splits long paragraphs within the configured maximum", () => {
    const source = Array.from({ length: 120 }, (_, i) => "Kalimat nomor " + (i + 1) + " untuk pengujian.").join(" ");
    const chunks = splitTranscript(source, 180);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 180)).toBe(true);
  });
});
