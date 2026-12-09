import {NextRequest,NextResponse} from "next/server";
import {GEMINI_TTS_MODELS,GEMINI_TTS_VOICES,getApiKeyStatus,getStudioConfig} from "@/lib/config";
import {isAuthorizedStudioRequest} from "@/lib/auth";
export const runtime="nodejs";
export async function GET(request:NextRequest){
  if(!isAuthorizedStudioRequest(request))return NextResponse.json({error:"Akses studio tidak sah."},{status:401});
  try{
    const config=getStudioConfig(),keyStatus=getApiKeyStatus(),keys=keyStatus.keys;
    const duplicateMessage=keyStatus.duplicates.length?" Duplikat dinonaktifkan otomatis: "+keyStatus.duplicates.map(x=>"GOOGLE_API_KEY_"+x.slot+" sama dengan GOOGLE_API_KEY_"+x.duplicateOf).join("; ")+".":"";
    const geminiReady=config.providerMode==="gemini"&&config.enabled&&config.internalStudioOnly&&config.policyApproved&&keys.length>0;
    const baseMessage=config.providerMode==="mock"?"Mode simulasi aktif; tidak ada permintaan ke Google.":geminiReady?"Gemini TTS aktif; setiap job memakai project yang dipilih.":"Gemini terkunci. Periksa provider, aktivasi TTS, dan flag studio internal.";
    return NextResponse.json({
      provider:config.providerMode,model:config.model,voice:config.voice,language:"Deteksi otomatis sesuai naskah (Bahasa Indonesia dan Inggris)",
      models:GEMINI_TTS_MODELS,voices:GEMINI_TTS_VOICES,
      keyCount:keys.length,keySlots:keys.map(x=>x.slot),duplicateSlots:keyStatus.duplicates,
      geminiReady,enabled:config.providerMode==="mock"||geminiReady,internalStudioOnly:config.internalStudioOnly,
      automationEnabled:Boolean(process.env.CADAS_AUTOMATION_TOKEN && process.env.CADAS_AUTOMATION_TOKEN.length>=32),policyApprovalRecorded:config.policyApproved,
      message:baseMessage+duplicateMessage
    });
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Konfigurasi tidak valid."},{status:500});}
}
