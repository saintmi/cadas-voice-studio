import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { put } from "@vercel/blob";

export const runtime = "nodejs";
export const maxDuration = 300;

const SOURCE_URL = "https://wqqsmlgw3zzk0eg7.public.blob.vercel-storage.com/cadas-h01-audio/CADAS_H01_Narasi_Kore_Timeline_1796372712742-CSxWYU5n7KmibD6VWmlWGX5ssWf0Ut.wav";

function tokenMatches(candidate: string | null, expected: string): boolean {
  if (!candidate) return false;
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function readChunks(wav: Buffer): { fmt: Buffer; data: Buffer; dataStart: number } {
  if (wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Source file is not a RIFF/WAVE file.");
  }
  let offset = 12;
  let fmt: Buffer | undefined;
  let data: Buffer | undefined;
  let dataStart = -1;
  while (offset + 8 <= wav.length) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    if (end > wav.length) throw new Error("Truncated WAV chunk.");
    if (id === "fmt ") fmt = wav.subarray(start, end);
    if (id === "data") { data = wav.subarray(start, end); dataStart = start; }
    offset = end + (size % 2);
  }
  if (!fmt || !data || dataStart < 0) throw new Error("WAV fmt/data chunks were not found.");
  return { fmt, data, dataStart };
}

function speedUpPcm16Mono(source: Buffer, targetFrames: number): Buffer {
  if (source.length % 2 !== 0 || targetFrames <= 0) throw new Error("Invalid PCM dimensions.");
  const sourceFrames = source.length / 2;
  const output = Buffer.alloc(targetFrames * 2);
  const scale = sourceFrames / targetFrames;
  for (let i = 0; i < targetFrames; i += 1) {
    const position = i * scale;
    const left = Math.min(sourceFrames - 1, Math.floor(position));
    const right = Math.min(sourceFrames - 1, left + 1);
    const fraction = position - left;
    const a = source.readInt16LE(left * 2);
    const b = source.readInt16LE(right * 2);
    const sample = Math.max(-32768, Math.min(32767, Math.round(a + (b - a) * fraction)));
    output.writeInt16LE(sample, i * 2);
  }
  return output;
}

function createWav(fmt: Buffer, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + 8 + fmt.length + 8 + data.length);
  out.write("RIFF", 0);
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(fmt.length, 16);
  fmt.copy(out, 20);
  const dataHeader = 20 + fmt.length;
  out.write("data", dataHeader);
  out.writeUInt32LE(data.length, dataHeader + 4);
  data.copy(out, dataHeader + 8);
  return out;
}

export async function GET(request: NextRequest) {
  const expected = process.env.H01_VOICEOVER_JOB_TOKEN ?? "";
  if (!expected || !tokenMatches(request.nextUrl.searchParams.get("token"), expected)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const response = await fetch(SOURCE_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not read source H01 audio: HTTP " + response.status);
    const original = Buffer.from(await response.arrayBuffer());
    const { fmt, data } = readChunks(original);

    const formatTag = fmt.readUInt16LE(0);
    const channels = fmt.readUInt16LE(2);
    const sampleRate = fmt.readUInt32LE(4);
    const bitsPerSample = fmt.readUInt16LE(14);
    if (formatTag !== 1 || channels !== 1 || sampleRate !== 24000 || bitsPerSample !== 16) {
      throw new Error("Expected mono 24kHz PCM16 WAV; received incompatible WAV.");
    }

    const framesPerSecond = sampleRate;
    const startFrame = 156 * framesPerSecond;
    const sourceEndFrame = Math.round((156 + 71.66) * framesPerSecond);
    const targetSpeechMs = 69800;
    const targetFrames = Math.round(targetSpeechMs * framesPerSecond / 1000);
    const tailStartFrame = 236 * framesPerSecond;
    const totalFrames = 424 * framesPerSecond;
    const bytesPerFrame = channels * bitsPerSample / 8;

    if (data.length !== totalFrames * bytesPerFrame) throw new Error("Source timeline length is not 424 seconds.");
    if (sourceEndFrame > tailStartFrame || startFrame >= sourceEndFrame) throw new Error("Source second narration block has unexpected timing.");

    const prefix = data.subarray(0, startFrame * bytesPerFrame);
    const speech = data.subarray(startFrame * bytesPerFrame, sourceEndFrame * bytesPerFrame);
    const sped = speedUpPcm16Mono(speech, targetFrames);
    const newSpeechEnd = startFrame + targetFrames;
    const tail = data.subarray(tailStartFrame * bytesPerFrame);
    const silenceFrames = tailStartFrame - newSpeechEnd;
    if (silenceFrames < 10 * framesPerSecond) throw new Error("Retimed block would not leave a full 10-second silent interval.");
    const silence = Buffer.alloc(silenceFrames * bytesPerFrame);
    const finalData = Buffer.concat([prefix, sped, silence, tail]);
    if (finalData.length !== totalFrames * bytesPerFrame) throw new Error("Retimed WAV does not preserve 424-second duration.");

    const repaired = createWav(fmt, finalData);
    const blob = await put(
      "cadas-h01-audio/CADAS_H01_Narasi_Kore_Timeline_RETIMED_" + Date.now() + ".wav",
      repaired,
      { access: "public", contentType: "audio/wav", addRandomSuffix: true, multipart: true, cacheControlMaxAge: 3600 }
    );

    return NextResponse.json({
      ok: true,
      url: blob.url,
      downloadUrl: blob.downloadUrl,
      bytes: repaired.length,
      durationSeconds: finalData.length / bytesPerFrame / framesPerSecond,
      retimedBlock: {
        originalDurationMs: Math.round(speech.length / bytesPerFrame / framesPerSecond * 1000),
        newDurationMs: targetSpeechMs,
        speedFactor: Number((speech.length / bytesPerFrame / targetFrames).toFixed(5)),
        pitchPreserved: false,
        note: "Linear PCM resampling used; pitch rises slightly. No words are removed."
      },
      verifiedTimeline: "07:04",
      preservedSilentWindows: ["02:26–02:36", "03:46–03:56", "05:12–05:22", "06:18–06:28"],
      provider: "offline PCM repair of Gemini-generated audio; no additional Gemini calls"
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "H01 audio repair failed." },
      { status: 502 }
    );
  }
}
