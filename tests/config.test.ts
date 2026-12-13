import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_TTS_MODEL, DEFAULT_GEMINI_TTS_VOICE, GEMINI_TTS_MODELS, GEMINI_TTS_VOICES, getStudioConfig, inspectApiKeys, isGeminiTtsModel, isGeminiTtsVoice, readApiKeys } from "../lib/config";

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


describe("Gemini-first provider defaults", () => {\n  it("defaults to real Gemini and ignores legacy feature-lock flags", () => {\n    const config = getStudioConfig({ GEMINI_TTS_ENABLED: "false", GEMINI_INTERNAL_STUDIO_ONLY: "false" });\n    expect(config.providerMode).toBe("gemini");\n    expect(config.enabled).toBe(true);\n    expect(config.internalStudioOnly).toBe(true);\n  });\n});\n\ndescribe("Gemini TTS model and voice configuration", () => {
  it("defaults to Flash-Lite and Charon", () => {
    const config = getStudioConfig({});
    expect(config.model).toBe(DEFAULT_GEMINI_TTS_MODEL);
    expect(config.voice).toBe(DEFAULT_GEMINI_TTS_VOICE);
    expect(config.model).toBe("gemini-3.8-flash-lite-tts");
    expect(config.voice).toBe("Charon");
  });


  it("allows only the two verified Gemini 3.8 TTS models", () => {
    expect(GEMINI_TTS_MODELS.map(model => model.id)).toEqual([
      "gemini-3.8-flash-lite-tts",
      "gemini-3.8-flash-tts"
    ]);
    expect(isGeminiTtsModel("gemini-3.8-flash-tts")).toBe(true);
    expect(isGeminiTtsModel("gemini-2.5-pro-tts")).toBe(false);
    expect(getStudioConfig({ GEMINI_TTS_MODEL: "unknown-model" }).model).toBe(DEFAULT_GEMINI_TTS_MODEL);
  });

  it("exposes the official 30 prebuilt voices and validates selected voices", () => {
    expect(GEMINI_TTS_VOICES).toHaveLength(30);
    expect(isGeminiTtsVoice("Kore")).toBe(true);
    expect(isGeminiTtsVoice("Puck")).toBe(true);
    expect(isGeminiTtsVoice("not-a-voice")).toBe(false);
    expect(getStudioConfig({ GEMINI_TTS_VOICE: "not-a-voice" }).voice).toBe(DEFAULT_GEMINI_TTS_VOICE);
  });
});
