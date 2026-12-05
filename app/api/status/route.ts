import {NextRequest,NextResponse} from "next/server";
import {getApiKeyStatus,getStudioConfig,verifyStudioPassword,KOKORO_VOICES} from "@/lib/config";
export const runtime="nodejs";
export async function GET(request:NextRequest){
  if(!verifyStudioPassword(request.headers.get("x-studio-password")))return NextResponse.json({error:"Password studio tidak valid."},{status:401});
  try{
    const config=getStudioConfig(),keyStatus=getApiKeyStatus(),keys=keyStatus.keys;
    const duplicateMessage=keyStatus.duplicates.length?" Duplikat dinonaktifkan otomatis: "+keyStatus.duplicates.map(x=>"GOOGLE_API_KEY_"+x.slot+" sama dengan GOOGLE_API_KEY_"+x.duplicateOf).join("; ")+".":"";
    const geminiReady=config.providerMode==="gemini"&&config.enabled&&config.internalStudioOnly&&keys.length>0;
    const providers=["mock",...(config.kokoroReady?["kokoro"]:[]),...(geminiReady?["gemini"]:[])];
    const baseMessage=config.kokoroReady?"Kokoro endpoint terhubung; suara US dan UK tersedia.":config.providerMode==="kokoro"?"Kokoro belum dikonfigurasi. Isi KOKORO_TTS_BASE_URL pada environment server.":config.providerMode==="mock"?"Mode simulasi aktif; konfigurasi endpoint Kokoro diperlukan untuk audio AI.":"Gemini terkunci. Periksa provider, aktivasi TTS, dan flag studio internal.";
    return NextResponse.json({
      provider:config.providerMode,model:config.providerMode==="kokoro"?"kokoro":config.model,voice:config.voice,language:"English (US/UK) dan bahasa lain sesuai kemampuan model",
      providers,voices:KOKORO_VOICES,kokoroReady:config.kokoroReady,
      keyCount:keys.length,keySlots:keys.map(x=>x.slot),duplicateSlots:keyStatus.duplicates,
      geminiReady,enabled:true,internalStudioOnly:config.internalStudioOnly,
      message:baseMessage+duplicateMessage
    });
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Konfigurasi tidak valid."},{status:500});}
}
