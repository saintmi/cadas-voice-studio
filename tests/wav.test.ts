import { describe, expect, it } from "vitest";
import { createMockWav, mergeWavFiles } from "../lib/wav";

describe("WAV utilities", () => {
  it("creates a valid RIFF/WAVE file", () => {
    const wav = createMockWav(1);
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.toString("ascii", 8, 12)).toBe("WAVE");
    expect(wav.toString("ascii", 36, 40)).toBe("data");
    expect(wav.readUInt32LE(4) + 8).toBe(wav.length);
  });
  it("merges same-format audio segments with silence gaps", () => {
    const a = createMockWav(0.25);
    const b = createMockWav(0.5);
    const merged = mergeWavFiles([a, b], 280);
    expect(merged.toString("ascii", 0, 4)).toBe("RIFF");
    expect(merged.readUInt32LE(4) + 8).toBe(merged.length);
    expect(merged.readUInt32LE(40)).toBeGreaterThan(a.readUInt32LE(40) + b.readUInt32LE(40));
  });
  it("rejects empty, invalid and mixed-format input", () => {
    expect(() => mergeWavFiles([])).toThrow();
    expect(() => mergeWavFiles([Buffer.from("nope")])).toThrow();
    const other = Buffer.from(createMockWav(0.1));
    other.writeUInt32LE(22050, 24);
    expect(() => mergeWavFiles([createMockWav(0.1), other])).toThrow();
  });
});
