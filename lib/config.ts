export type ProviderMode = "mock" | "gemini" | "kokoro";
export type ApiKeyEntry = { slot: number; key: string };
export type DuplicateKeySlot = { slot: number; duplicateOf: number };
export type ApiKeyReadResult = { keys: ApiKeyEntry[]; duplicates: DuplicateKeySlot[] };

function parseBoolean(value: string | undefined, fallback = false): boolean {
  if (value == null || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}
function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !normalized || normalized.startsWith("replace-with-") || normalized.startsWith("paste-") || normalized.startsWith("your_") || normalized === "todo";
}
export function inspectApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyReadResult {
  const outOfRange = Object.keys(env).map(name => /^GOOGLE_API_KEY_(\\d+)$/.exec(name))
    .filter((match): match is RegExpExecArray => Boolean(match)).map(match => Number(match[1])).filter(slot => slot > 152 || slot < 1);
  if (outOfRange.length) throw new Error("Nomor GOOGLE_API_KEY harus berada pada rentang 1 sampai 152.");
  const indexed: ApiKeyEntry[] = [];
  for (let slot = 1; slot <= 152; slot += 1) {
    const value = env["GOOGLE_API_KEY_" + slot];
    if (value != null && !isPlaceholder(value)) indexed.push({ slot, key: value.trim() });
  }
  if (!indexed.length) {
    const raw = env.GEMINI_API_KEYS_JSON;
    if (!raw || raw.trim() === "" || raw.trim() === "[]") return { keys: [], duplicates: [] };
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new Error("GEMINI_API_KEYS_JSON harus berupa JSON array yang valid."); }
    if (!Array.isArray(parsed) || parsed.length > 152) throw new Error("GEMINI_API_KEYS_JSON harus berupa array maksimal 152 API key.");
    parsed.forEach((item,index) => {
      if (typeof item !== "string" || isPlaceholder(item)) throw new Error("GEMINI_API_KEYS_JSON berisi nilai kosong atau placeholder yang belum diganti.");
      indexed.push({ slot:index+1, key:item.trim() });
    });
  }
  const keys: ApiKeyEntry[] = [], duplicates: DuplicateKeySlot[] = [], firstSlotByValue = new Map<string, number>();
  for (const entry of indexed) {
    const firstSlot = firstSlotByValue.get(entry.key);
    if (firstSlot !== undefined) { duplicates.push({ slot:entry.slot, duplicateOf:firstSlot }); continue; }
    firstSlotByValue.set(entry.key,entry.slot); keys.push(entry);
  }
  return { keys, duplicates };
}
export function readApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyEntry[] { return inspectApiKeys(env).keys; }
export function getApiKeyStatus(): ApiKeyReadResult { return inspectApiKeys(process.env); }
export function getApiKeys(): ApiKeyEntry[] { return getApiKeyStatus().keys; }

export const KOKORO_VOICES = [
  { id: "af_heart", label: "Heart · US female" },
  { id: "af_bella", label: "Bella · US female" },
  { id: "af_nicole", label: "Nicole · US female" },
  { id: "af_sarah", label: "Sarah · US female" },
  { id: "af_sky", label: "Sky · US female" },
  { id: "am_adam", label: "Adam · US male" },
  { id: "am_michael", label: "Michael · US male" },
  { id: "bf_emma", label: "Emma · UK female" },
  { id: "bf_isabella", label: "Isabella · UK female" },
  { id: "bm_george", label: "George · UK male" },
  { id: "bm_lewis", label: "Lewis · UK male" }
] as const;
export function getStudioConfig(env: Record<string,string|undefined> = process.env) {
  const provider = (env.TTS_PROVIDER ?? "mock").toLowerCase();
  const providerMode: ProviderMode = provider === "gemini" ? "gemini" : provider === "kokoro" ? "kokoro" : "mock";
  const model = env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
  const geminiVoice = env.GEMINI_TTS_VOICE ?? "Kore";
  const voice = env.KOKORO_TTS_VOICE ?? "af_heart";
  const kokoroBaseUrl = (env.KOKORO_TTS_BASE_URL ?? "").trim().replace(/\\/+$/, "");
  const kokoroApiKey = env.KOKORO_TTS_API_KEY ?? "";
  const kokoroReady = Boolean(kokoroBaseUrl);
  const enabled = parseBoolean(env.GEMINI_TTS_ENABLED);
  const internalStudioOnly = parseBoolean(env.GEMINI_INTERNAL_STUDIO_ONLY);
  const password = env.STUDIO_ACCESS_PASSWORD ?? "";
  const maxInputChars = Number(env.TTS_MAX_INPUT_CHARS ?? 30000);
  const segmentMaxChars = Number(env.TTS_SEGMENT_MAX_CHARS ?? 3500);
  const maxSegments = Number(env.TTS_MAX_SEGMENTS ?? 12);
  return {
    providerMode, model, voice, geminiVoice, enabled, internalStudioOnly, password, kokoroBaseUrl, kokoroApiKey, kokoroReady,
    maxInputChars: Number.isFinite(maxInputChars) ? Math.max(1000, maxInputChars) : 30000,
    segmentMaxChars: Number.isFinite(segmentMaxChars) ? Math.min(6000, Math.max(500, segmentMaxChars)) : 3500,
    maxSegments: Number.isFinite(maxSegments) ? Math.min(20, Math.max(1, maxSegments)) : 12
  };
}
export function verifyStudioPassword(candidate: string | null): boolean {
  const configured = process.env.STUDIO_ACCESS_PASSWORD ?? "";
  return configured.length >= 16 && Boolean(candidate) && candidate === configured;
}
