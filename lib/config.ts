export type ProviderMode = "mock" | "gemini";
export type ApiKeyEntry = { slot: number; key: string };
export type DuplicateKeySlot = { slot: number; duplicateOf: number };
export type ApiKeyReadResult = { keys: ApiKeyEntry[]; duplicates: DuplicateKeySlot[] };

export const GEMINI_TTS_MODELS = [
  { id: "gemini-3.8-flash-lite-tts", label: "Gemini 3.8 Flash-Lite TTS", description: "Default · lebih efisien untuk produksi massal" },
  { id: "gemini-3.8-flash-tts", label: "Gemini 3.8 Flash TTS", description: "Kualitas ekspresif untuk narasi studio dan dialog kompleks" }
] as const;

export const GEMINI_TTS_VOICES = [
  { id: "Kore", style: "Firm" },
  { id: "Zephyr", style: "Bright" },
  { id: "Puck", style: "Upbeat" },
  { id: "Charon", style: "Informative" },
  { id: "Fenrir", style: "Excitable" },
  { id: "Leda", style: "Youthful" },
  { id: "Orus", style: "Firm" },
  { id: "Aoede", style: "Breezy" },
  { id: "Callirrhoe", style: "Easy-going" },
  { id: "Autonoe", style: "Bright" },
  { id: "Enceladus", style: "Breathy" },
  { id: "Iapetus", style: "Clear" },
  { id: "Umbriel", style: "Easy-going" },
  { id: "Algieba", style: "Smooth" },
  { id: "Despina", style: "Smooth" },
  { id: "Erinome", style: "Clear" },
  { id: "Algenib", style: "Gravelly" },
  { id: "Rasalgethi", style: "Informative" },
  { id: "Laomedeia", style: "Upbeat" },
  { id: "Achernar", style: "Soft" },
  { id: "Alnilam", style: "Firm" },
  { id: "Schedar", style: "Even" },
  { id: "Gacrux", style: "Mature" },
  { id: "Pulcherrima", style: "Forward" },
  { id: "Achird", style: "Friendly" },
  { id: "Zubenelgenubi", style: "Casual" },
  { id: "Vindemiatrix", style: "Gentle" },
  { id: "Sadachbia", style: "Lively" },
  { id: "Sadaltager", style: "Knowledgeable" },
  { id: "Sulafat", style: "Warm" }
] as const;

export const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const DEFAULT_GEMINI_TTS_VOICE = "Charon";

export function isGeminiTtsModel(value: unknown): value is typeof GEMINI_TTS_MODELS[number]["id"] {
  return typeof value === "string" && GEMINI_TTS_MODELS.some(model => model.id === value);
}
export function isGeminiTtsVoice(value: unknown): value is typeof GEMINI_TTS_VOICES[number]["id"] {
  return typeof value === "string" && GEMINI_TTS_VOICES.some(voice => voice.id === value);
}

function parseBoolean(value: string | undefined, fallback = false): boolean {
  if (value == null || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}
function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !normalized || normalized.startsWith("replace-with-") || normalized.startsWith("paste-") || normalized.startsWith("your_") || normalized === "todo";
}
export function inspectApiKeys(env: Record<string, string | undefined> = process.env): ApiKeyReadResult {
  const outOfRange = Object.keys(env).map(name => /^GOOGLE_API_KEY_(\d+)$/.exec(name))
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

export function getStudioConfig(env: Record<string, string | undefined> = process.env) {
  const provider = (env.TTS_PROVIDER ?? "gemini").toLowerCase();
  const providerMode: ProviderMode = provider === "gemini" ? "gemini" : "mock";
  const model = isGeminiTtsModel(env.GEMINI_TTS_MODEL) ? env.GEMINI_TTS_MODEL : DEFAULT_GEMINI_TTS_MODEL;
  const voice = isGeminiTtsVoice(env.GEMINI_TTS_VOICE) ? env.GEMINI_TTS_VOICE : DEFAULT_GEMINI_TTS_VOICE;
  const enabled = true; // Legacy GEMINI_TTS_ENABLED is ignored; provider availability is determined by API keys.
  // This flag confirms adult-operator access only; it is not Google's legal approval.
  const internalStudioOnly = true; // Access is enforced by operator password or machine token, not a second feature flag.
  const password = env.STUDIO_ACCESS_PASSWORD ?? "";
  const maxInputChars = Number(env.TTS_MAX_INPUT_CHARS ?? 30000);
  const segmentMaxChars = Number(env.TTS_SEGMENT_MAX_CHARS ?? 3500);
  const maxSegments = Number(env.TTS_MAX_SEGMENTS ?? 12);
  return {
    providerMode, model, voice, enabled, internalStudioOnly, password,
    maxInputChars: Number.isFinite(maxInputChars) ? Math.max(1000, maxInputChars) : 30000,
    segmentMaxChars: Number.isFinite(segmentMaxChars) ? Math.min(6000, Math.max(500, segmentMaxChars)) : 3500,
    maxSegments: Number.isFinite(maxSegments) ? Math.min(20, Math.max(1, maxSegments)) : 12
  };
}
export function verifyStudioPassword(candidate: string | null): boolean {
  const configured = process.env.STUDIO_ACCESS_PASSWORD ?? "";
  return configured.length >= 16 && Boolean(candidate) && candidate === configured;
}
