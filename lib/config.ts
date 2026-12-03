export type ProviderMode = "mock" | "gemini";

function parseBoolean(value: string | undefined, fallback = false): boolean {
  if (value == null || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export function getApiKeys(): string[] {
  const raw = process.env.GEMINI_API_KEYS_JSON;
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("GEMINI_API_KEYS_JSON harus berupa JSON array yang valid.");
  }
  if (!Array.isArray(parsed) || parsed.length > 150) {
    throw new Error("GEMINI_API_KEYS_JSON harus berupa array maksimal 150 API key.");
  }
  const keys = parsed.map((item) => typeof item === "string" ? item.trim() : "");
  if (keys.some((key) => !key || key.startsWith("REPLACE_WITH_"))) {
    throw new Error("Daftar API key berisi nilai kosong atau placeholder yang belum diganti.");
  }
  return keys;
}

export function getStudioConfig() {
  const provider = (process.env.TTS_PROVIDER ?? "mock").toLowerCase();
  const providerMode: ProviderMode = provider === "gemini" ? "gemini" : "mock";
  const model = process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
  const voice = process.env.GEMINI_TTS_VOICE ?? "Kore";
  const enabled = parseBoolean(process.env.GEMINI_TTS_ENABLED);
  const policyApproved = parseBoolean(process.env.GEMINI_POLICY_APPROVED);
  const password = process.env.STUDIO_ACCESS_PASSWORD ?? "";
  const maxInputChars = Number(process.env.TTS_MAX_INPUT_CHARS ?? 30000);
  const segmentMaxChars = Number(process.env.TTS_SEGMENT_MAX_CHARS ?? 3500);
  const maxSegments = Number(process.env.TTS_MAX_SEGMENTS ?? 12);
  return {
    providerMode, model, voice, enabled, policyApproved, password,
    maxInputChars: Number.isFinite(maxInputChars) ? Math.max(1000, maxInputChars) : 30000,
    segmentMaxChars: Number.isFinite(segmentMaxChars) ? Math.min(6000, Math.max(500, segmentMaxChars)) : 3500,
    maxSegments: Number.isFinite(maxSegments) ? Math.min(20, Math.max(1, maxSegments)) : 12
  };
}

export function verifyStudioPassword(candidate: string | null): boolean {
  const configured = process.env.STUDIO_ACCESS_PASSWORD ?? "";
  return configured.length >= 16 && Boolean(candidate) && candidate === configured;
}
