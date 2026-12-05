import { getStudioConfig, isGeminiTtsModel, isGeminiTtsVoice } from "./config";
import { wrapPcmAsWav } from "./wav";

type AudioContent = { type?: string; data?: string; mime_type?: string; mimeType?: string };
type InteractionsResponse = {
  output_audio?: AudioContent;
  steps?: Array<{ type?: string; content?: AudioContent[] }>;
  error?: { message?: string; status?: string };
};

export async function synthesizeGemini(
  text: string,
  apiKey: string,
  paceHint?: string,
  selectedModel?: string,
  selectedVoice?: string
): Promise<Buffer> {
  const config = getStudioConfig();
  const model = isGeminiTtsModel(selectedModel) ? selectedModel : config.model;
  const voice = isGeminiTtsVoice(selectedVoice) ? selectedVoice : config.voice;
  const style = paceHint ?? "Warm, clear, friendly teacher voice. Natural moderate pace and pronunciation appropriate to the transcript language. Read the transcript verbatim; do not summarize, translate, add, or omit words.";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        model,
        input: [{
          type: "user_input",
          content: [{
            type: "text",
            text,
            annotations: [{ type: "speech_metadata", style }]
          }]
        }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice }] }
      }),
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 1200);
      throw new Error("Google Gemini TTS API " + response.status + ": " + detail);
    }

    const result = await response.json() as InteractionsResponse;
    const fallback = (result.steps ?? [])
      .filter(step => step.type === "model_output")
      .flatMap(step => step.content ?? [])
      .find(part => part.type === "audio" && part.data);
    const audioPart = result.output_audio?.data ? result.output_audio : fallback;
    if (!audioPart?.data) throw new Error("Gemini menyelesaikan respons tanpa payload audio. Segmen tidak diekspor.");

    const audio = Buffer.from(audioPart.data, "base64");
    if (audio.length >= 44 && audio.toString("ascii", 0, 4) === "RIFF" && audio.toString("ascii", 8, 12) === "WAVE") return audio;

    const mime = (audioPart.mime_type ?? audioPart.mimeType ?? "").toLowerCase();
    if (mime.includes("l16") || mime.includes("pcm")) return wrapPcmAsWav(audio, 24000, 1, 16);
    throw new Error("Format audio Gemini tidak dikenali (" + (mime || "unknown") + "); ekspor dibatalkan.");
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("Permintaan Gemini TTS melewati batas waktu 120 detik.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
