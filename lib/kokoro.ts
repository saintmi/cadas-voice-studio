import { getStudioConfig } from "@/lib/config";

export async function synthesizeKokoro(text: string, voice: string, speed = 1): Promise<Buffer> {
  const config = getStudioConfig();
  if (!config.kokoroReady) throw new Error("Kokoro belum dikonfigurasi. Isi KOKORO_TTS_BASE_URL pada environment server.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const headers: Record<string,string> = { "Content-Type": "application/json", "Accept": "audio/wav" };
    if (config.kokoroApiKey) headers.Authorization = "Bearer " + config.kokoroApiKey;
    const response = await fetch(config.kokoroBaseUrl + "/v1/audio/speech", {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: process.env.KOKORO_TTS_MODEL ?? "kokoro",
        input: text,
        voice,
        response_format: "wav",
        speed: Math.max(0.7, Math.min(1.2, speed))
      }),
      signal: controller.signal,
      cache: "no-store"
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 800);
      throw new Error("Kokoro TTS API " + response.status + ": " + detail);
    }
    const audio = Buffer.from(await response.arrayBuffer());
    if (audio.length < 44 || audio.toString("ascii",0,4) !== "RIFF" || audio.toString("ascii",8,12) !== "WAVE") {
      throw new Error("Kokoro mengembalikan audio yang bukan WAV RIFF valid.");
    }
    return audio;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("Permintaan Kokoro melewati batas waktu 120 detik.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
