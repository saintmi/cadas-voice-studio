import { describe, expect, it } from "vitest";
import { readApiKeys } from "../lib/config";

describe("readApiKeys", () => {
  it("reads numbered GOOGLE_API_KEY variables up to 152", () => {
    const env: Record<string, string | undefined> = {};
    for (let i = 1; i <= 152; i += 1) env["GOOGLE_API_KEY_" + i] = "fake-test-key-" + i;
    const keys = readApiKeys(env);
    expect(keys).toHaveLength(152);
    expect(keys[0]).toEqual({ slot: 1, key: "fake-test-key-1" });
    expect(keys[151]).toEqual({ slot: 152, key: "fake-test-key-152" });
  });

  it("ignores blank and example placeholder values while preserving original slot numbers", () => {
    const keys = readApiKeys({
      GOOGLE_API_KEY_1: "replace-with-google-ai-studio-key-001",
      GOOGLE_API_KEY_2: "test-key-two",
      GOOGLE_API_KEY_7: "test-key-seven"
    });
    expect(keys).toEqual([
      { slot: 2, key: "test-key-two" },
      { slot: 7, key: "test-key-seven" }
    ]);
  });

  it("keeps JSON-array compatibility when no numbered keys exist", () => {
    expect(readApiKeys({ GEMINI_API_KEYS_JSON: '["old-key-1","old-key-2"]' })).toEqual([
      { slot: 1, key: "old-key-1" },
      { slot: 2, key: "old-key-2" }
    ]);
  });

  it("rejects duplicate keys and indexes outside the supported range", () => {
    expect(() => readApiKeys({ GOOGLE_API_KEY_1: "same", GOOGLE_API_KEY_2: "same" })).toThrow(/duplikat/i);
    expect(() => readApiKeys({ GOOGLE_API_KEY_153: "too-many" })).toThrow(/1 sampai 152/i);
  });
});
