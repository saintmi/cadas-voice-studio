import { NextRequest, NextResponse } from "next/server";
import { getApiKeys, getStudioConfig, verifyStudioPassword } from "@/lib/config";
import { synthesizeGemini } from "@/lib/gemini";
import { splitTranscript } from "@/lib/text";
import { createMockWav, mergeWavFiles } from "@/lib/wav";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  if (!verifyStudioPassword(request.headers.get("x-studio-password"))) {
    return NextResponse.json({ error: "Password studio tidak valid." }, { status: 401 });
  }

  try {
    const config = getStudioConfig();
    const body = await request.json() as { text?: string; credentialSlot?: number };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return NextResponse.json({ error: "Naskah belum diisi." }, { status: 400 });
    if (text.length > config.maxInputChars) {
      return NextResponse.json({ error: "Naskah melebihi batas " + config.maxInputChars + " karakter." }, { status: 413 });
    }

    const segments = splitTranscript(text, config.segmentMaxChars);
    if (!segments.length) return NextResponse.json({ error: "Naskah kosong setelah validasi." }, { status: 400 });
    if (segments.length > config.maxSegments) {
      return NextResponse.json({ error: "Naskah menjadi " + segments.length + " segmen; batas saat ini " + config.maxSegments + "." }, { status: 413 });
    }

    const started = Date.now();
    let wav: Buffer;
    if (config.providerMode === "mock") {
      wav = createMockWav(Math.max(1, Math.min(8, segments.length * 1.4)));
    } else {
      if (!config.enabled || !config.policyApproved) {
        return NextResponse.json({ error: "Gemini dikunci sampai GEMINI_TTS_ENABLED=true dan GEMINI_POLICY_APPROVED=true. Konfirmasi kebijakan Google harus diperoleh lebih dahulu." }, { status: 423 });
      }
      const keys = getApiKeys();
      const requestedSlot = Number(body.credentialSlot ?? keys[0]?.slot);
      const selected = keys.find((entry) => entry.slot === requestedSlot);
      if (!selected) {
        return NextResponse.json({ error: "Pilih nomor GOOGLE_API_KEY yang terkonfigurasi." }, { status: 400 });
      }
      const parts: Buffer[] = [];
      for (const segment of segments) {
        // Sequential requests: a quota error stops this job. No project hopping.
        parts.push(await synthesizeGemini(segment, selected.key));
      }
      wav = mergeWavFiles(parts, 280);
    }

    const filename = "cadas-voice-" + new Date().toISOString().replace(/[:.]/g, "-") + ".wav";
    return new NextResponse(new Uint8Array(wav), {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Disposition": "attachment; filename=\"" + filename + "\"",
        "Cache-Control": "no-store",
        "X-TTS-Provider": config.providerMode,
        "X-TTS-Model": config.providerMode === "mock" ? "mock-audio" : config.model,
        "X-TTS-Voice": config.voice,
        "X-TTS-Segments": String(segments.length),
        "X-TTS-Duration-Ms": String(Date.now() - started)
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Produksi audio gagal.";
    const limited = /429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
    return NextResponse.json({
      error: limited
        ? "Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project."
        : message
    }, { status: limited ? 429 : 502 });
  }
}
