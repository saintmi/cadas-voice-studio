import { NextRequest, NextResponse } from "next/server";
import { getApiKeyStatus, getStudioConfig, verifyStudioPassword } from "@/lib/config";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!verifyStudioPassword(request.headers.get("x-studio-password"))) {
    return NextResponse.json({ error: "Password studio tidak valid." }, { status: 401 });
  }
  try {
    const config = getStudioConfig();
    const keyStatus = getApiKeyStatus();
    const keys = keyStatus.keys;
    const duplicateMessage = keyStatus.duplicates.length
      ? " Duplikat dinonaktifkan otomatis: " + keyStatus.duplicates.map(item => "GOOGLE_API_KEY_" + item.slot + " sama dengan GOOGLE_API_KEY_" + item.duplicateOf).join("; ") + "."
      : "";
    const geminiReady = config.providerMode === "gemini" && config.enabled && config.policyApproved && keys.length > 0;
    const baseMessage = config.providerMode === "mock"
      ? "Mode simulasi aktif; tidak ada permintaan ke Google."
      : geminiReady
        ? "Gemini aktif; setiap job memakai project yang dipilih secara eksplisit."
        : "Gemini terkunci. Periksa konfigurasi dan persetujuan penggunaan dari Google.";
    return NextResponse.json({
      provider: config.providerMode,
      model: config.model,
      voice: config.voice,
      language: "Bahasa Indonesia (deteksi otomatis)",
      keyCount: keys.length,
      keySlots: keys.map((entry) => entry.slot),
      duplicateSlots: keyStatus.duplicates,
      geminiReady,
      enabled: config.providerMode === "mock" || geminiReady,
      policyGate: config.policyApproved,
      message: baseMessage + duplicateMessage
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Konfigurasi tidak valid." }, { status: 500 });
  }
}
