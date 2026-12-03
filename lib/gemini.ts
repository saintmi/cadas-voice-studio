import { getStudioConfig } from "@/lib/config";

type InteractionsResponse = {
  output_audio?: { data?: string };
  error?: { message?: string };
};

export async function synthesizeGemini(text: string, apiKey: string): Promise<Buffer> {
  const config = getStudioConfig();
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      model: config.model,
      input: [{
        type: "user_input",
        content: [{
          type: "text",
          text,
          annotations: [{
            type: "speech_metadata",
            style: "Narasi pembelajaran Bahasa Indonesia yang jelas, hangat, alami, bersahabat, artikulasi tegas, tempo sedang, dan jeda wajar. Ucapkan naskah persis seperti tertulis. Jangan menerjemahkan, meringkas, menambah, atau menghilangkan kata."
          }]
        }]
      }],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ voice: config.voice }]
      }
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error("Google Gemini API " + response.status + ": " + detail.slice(0, 1200));
  }

  const result = await response.json() as InteractionsResponse;
  const audioData = result.output_audio?.data;
  if (!audioData) throw new Error("Gemini mengembalikan respons tanpa audio. Segmen tidak dianggap berhasil.");
  const audio = Buffer.from(audioData, "base64");
  if (audio.length < 44 || audio.toString("ascii", 0, 4) !== "RIFF" || audio.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Respons Gemini bukan WAV RIFF yang valid; hasil tidak diekspor.");
  }
  return audio;
}
