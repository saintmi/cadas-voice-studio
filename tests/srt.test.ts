import { describe, expect, it } from "vitest";
import { groupSrtCues, parseSrt } from "../lib/srt";

const SAMPLE = [
  "1",
  "00:00:00,000 --> 00:00:05,000",
  "Halo siswa.",
  "",
  "2",
  "00:00:05,000 --> 00:00:10,000",
  "Kita mulai belajar.",
  "",
  "3",
  "00:00:20,000 --> 00:00:25,000",
  "Sekarang jawab.",
  "",
  "4",
  "00:00:35,000 --> 00:00:42,000",
  "Kita lanjut."
].join("\n");

describe("SRT parsing and timed grouping", () => {
  it("parses cue timestamps and preserves subtitle text", () => {
    const cues = parseSrt(SAMPLE);
    expect(cues).toHaveLength(4);
    expect(cues[0]).toEqual({ startMs: 0, endMs: 5000, text: "Halo siswa." });
    expect(cues[2].startMs).toBe(20000);
  });

  it("groups adjacent cues while preserving long pauses", () => {
    const groups = groupSrtCues(parseSrt(SAMPLE), 8000);
    expect(groups).toHaveLength(3);
    expect(groups.map(group => group.startMs)).toEqual([0, 20000, 35000]);
    expect(groups[0].text).toBe("Halo siswa. Kita mulai belajar.");
    expect(groups[0].cueCount).toBe(2);
  });

  it("rejects malformed and empty subtitles", () => {
    expect(() => parseSrt("")).toThrow();
    expect(() => parseSrt("1\n00:00:00 --> bad\ntext")).toThrow();
  });
});
