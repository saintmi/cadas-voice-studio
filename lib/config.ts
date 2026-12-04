export type ProviderMode = "mock" | "gemini";
export type ApiKeyEntry = { slot: number; key: string };
export type DuplicateKeySlot = { slot: number; duplicateOf: number };
export type ApiKeyReadResult = { keys: ApiKeyEntry[]; duplicates: DuplicateKeySlot[] };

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
 * Duplicate values are de-duplicated safely: the lowest numbered slot is kept,
 * later slots are reported and ignored. The credential itself is never exposed.
 */
export function inspectApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyReadResult {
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

  if (!indexed.length) {
    const raw = env.GEMINI_API_KEYS_JSON;
    if (!raw || raw.trim() === "" || raw.trim() === "[]") return { keys: [], duplicates: [] };

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error("GEMINI_API_KEYS_JSON harus berupa JSON array yang valid.");
    }
    if (!Array.isArray(parsed) || parsed.length > 152) {
      throw new Error("GEMINI_API_KEYS_JSON harus berupa array maksimal 152 API key.");
    }
    parsed.forEach((item,index) => {
      if (typeof item !== "string" || isPlaceholder(item)) {
        throw new Error("GEMINI_API_KEYS_JSON berisi nilai kosong atau placeholder yang belum diganti.");
      }
      indexed.push({slot:index+1,key:item.trim()});
    });
  }

  const keys: ApiKeyEntry[] = [];
  const duplicates: DuplicateKeySlot[] = [];
  const firstSlotByValue = new Map<string, number>();
  for (const entry of indexed) {
    const firstSlot = firstSlotByValue.get(entry.key);
    if (firstSlot !== undefined) {
      duplicates.push({slot:entry.slot,duplicateOf:firstSlot});
      continue;
    }
    firstSlotByValue.set(entry.key,entry.slot);
    keys.push(entry);
  }

  return {keys,duplicates};
}

export function readApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyEntry[] {
  return inspectApiKeys(env).keys;
}

export function getApiKeyStatus(): ApiKeyReadResult {
  return inspectApiKeys(process.env);
}

export function getApiKeys(): ApiKeyEntry[] {
  return getApiKeyStatus().keys;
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
