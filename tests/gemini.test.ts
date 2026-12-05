import { afterEach, describe, expect, it, vi } from "vitest";
import { synthesizeGemini } from "../lib/gemini";
import { createMockWav } from "../lib/wav";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Gemini TTS adapter", () => {
  it("sends the documented Interactions API schema with selected model and voice", async () => {
    const wav = createMockWav(0.2);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ output_audio: { data: wav.toString("base64"), mime_type: "audio/wav" } })
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await synthesizeGemini(
      "Good morning, everyone!",
      "test-api-key",
      "warm and encouraging",
      "gemini-3.8-flash-tts",
      "Puck"
    );

    expect(result.equals(wav)).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(options.headers["x-goog-api-key"]).toBe("test-api-key");
    const payload = JSON.parse(options.body);
    expect(payload).toMatchObject({
      model: "gemini-3.8-flash-tts",
      input: [{
        type: "user_input",
        content: [{
          type: "text",
          text: "Good morning, everyone!",
          annotations: [{ type: "speech_metadata", style: "warm and encouraging" }]
        }]
      }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: "Puck" }] }
    });
  });

  it("uses Flash-Lite and Kore defaults when no model or voice is selected", async () => {
    vi.stubEnv("GEMINI_TTS_MODEL", "gemini-3.8-flash-lite-tts");
    vi.stubEnv("GEMINI_TTS_VOICE", "Kore");
    const wav = createMockWav(0.1);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ steps: [{ type: "model_output", content: [{ type: "audio", data: wav.toString("base64"), mime_type: "audio/wav" }] }] })
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await synthesizeGemini("Hello", "test-api-key");
    expect(result.equals(wav)).toBe(true);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.model).toBe("gemini-3.8-flash-lite-tts");
    expect(payload.generation_config.speech_config).toEqual([{ voice: "Kore" }]);
  });

  it("surfaces provider errors and does not return fake audio", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => "invalid request"
    }));
    await expect(synthesizeGemini("Hello", "test-api-key")).rejects.toThrow(/Google Gemini TTS API 400: invalid request/);
  });
});
