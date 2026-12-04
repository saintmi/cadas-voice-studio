import { NextRequest, NextResponse } from "next/server";
import { getApiKeys, getStudioConfig, verifyStudioPassword } from "@/lib/config";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!verifyStudioPassword(request.headers.get("x-studio-password"))) {
    return NextResponse.json({ error: "Password studio tidak valid." }, { status: 401 });
  }
  try {
    const config = getStudioConfig();
    const keys = getApiKeys();
    const geminiReady = config.providerMode === "gemini" && config.enabled && config.policyApproved && keys.length > 0;
    return NextResponse.json({
      provider: config.providerMode,
      model: config.model,
      voice: config.voice,
      language: "Bahasa Indonesia (deteksi otomatis)",
      keyCount: keys.length,
      keySlots: keys.map((entry) => entry.slot),
      geminiReady,
      enabled: config.providerMode === "mock" || geminiReady,
      policyGate: config.policyApproved,
      message: config.providerMode === "mock"
        ? "Mode simulasi aktif; tidak ada permintaan ke Google."
        : geminiReady
          ? "Gemini aktif; setiap job memakai project yang dipilih secara eksplisit."
          : "Gemini terkunci. Periksa konfigurasi dan persetujuan penggunaan dari Google."
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Konfigurasi tidak valid." }, { status: 500 });
  }
}
