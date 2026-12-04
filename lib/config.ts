export type ProviderMode = "mock" | "gemini";
export type ApiKeyEntry = { slot: number; key: string };

function parseBoolean(value: string | undefined, fallback = false): boolean {
  if (value == null || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !normalized ||
    normalized.startsWith("replace-with-") ||
    normalized.startsWith("paste-") ||
    normalized.startsWith("your_") ||
    normalized === "todo";
}

/**
 * Preferred format:
 * GOOGLE_API_KEY_1=...
 * ...
 * GOOGLE_API_KEY_152=...
 *
 * GEMINI_API_KEYS_JSON remains supported as a backwards-compatible fallback.
 * Indexed variables take precedence when at least one non-placeholder is set.
 */
export function readApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyEntry[] {
  const outOfRange = Object.keys(env)
    .map((name) => /^GOOGLE_API_KEY_(\d+)$/.exec(name))
    .filter((match): match is RegExpExecArray => Boolean(match))
    .map((match) => Number(match[1]))
    .filter((slot) => slot > 152 || slot < 1);

  if (outOfRange.length) {
    throw new Error("Nomor GOOGLE_API_KEY harus berada pada rentang 1 sampai 152.");
  }

  const indexed: ApiKeyEntry[] = [];
  for (let slot = 1; slot <= 152; slot += 1) {
    const value = env["GOOGLE_API_KEY_" + slot];
    if (value == null || isPlaceholder(value)) continue;
    indexed.push({ slot, key: value.trim() });
  }

  if (indexed.length) {
    const seen = new Set<string>();
    const duplicates: number[] = [];
    for (const entry of indexed) {
      if (seen.has(entry.key)) duplicates.push(entry.slot);
      seen.add(entry.key);
    }
    if (duplicates.length) {
      throw new Error("Terdapat API key duplikat pada nomor: " + duplicates.join(", ") + ".");
    }
    return indexed;
  }

  const raw = env.GEMINI_API_KEYS_JSON;
  if (!raw || raw.trim() === "" || raw.trim() === "[]") return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("GEMINI_API_KEYS_JSON harus berupa JSON array yang valid.");
  }
  if (!Array.isArray(parsed) || parsed.length > 152) {
    throw new Error("GEMINI_API_KEYS_JSON harus berupa array maksimal 152 API key.");
  }

  const keys = parsed.map((item, index) => ({
    slot: index + 1,
    key: typeof item === "string" ? item.trim() : ""
  }));
  if (keys.some((entry) => isPlaceholder(entry.key))) {
    throw new Error("GEMINI_API_KEYS_JSON berisi nilai kosong atau placeholder yang belum diganti.");
  }
  if (new Set(keys.map((entry) => entry.key)).size !== keys.length) {
    throw new Error("GEMINI_API_KEYS_JSON berisi API key duplikat.");
  }
  return keys;
}

export function getApiKeys(): ApiKeyEntry[] {
  return readApiKeys(process.env);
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
