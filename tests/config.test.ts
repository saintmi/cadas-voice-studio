import { describe, expect, it } from "vitest";
import { inspectApiKeys, readApiKeys } from "../lib/config";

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

  it("keeps JSON-array compatibility and de-duplicates repeated values", () => {
    const result = inspectApiKeys({
      GEMINI_API_KEYS_JSON: '["old-key-1","old-key-2","old-key-1"]'
    });
    expect(result.keys).toEqual([
      { slot: 1, key: "old-key-1" },
      { slot: 2, key: "old-key-2" }
    ]);
    expect(result.duplicates).toEqual([{ slot: 3, duplicateOf: 1 }]);
  });

  it("keeps the first numbered key and disables later duplicate slots", () => {
    const result = inspectApiKeys({
      GOOGLE_API_KEY_18: "same-test-credential",
      GOOGLE_API_KEY_87: "same-test-credential",
      GOOGLE_API_KEY_88: "unique-test-credential"
    });
    expect(result.keys.map(item => item.slot)).toEqual([18,88]);
    expect(result.duplicates).toEqual([{ slot: 87, duplicateOf: 18 }]);
  });

  it("rejects indexes outside the supported range", () => {
    expect(() => readApiKeys({ GOOGLE_API_KEY_153: "too-many" })).toThrow(/1 sampai 152/i);
  });
});
