import {NextRequest,NextResponse} from "next/server";
import {getApiKeys,getStudioConfig,verifyStudioPassword,KOKORO_VOICES} from "@/lib/config";
import {synthesizeGemini} from "@/lib/gemini";
import {synthesizeKokoro} from "@/lib/kokoro";
import {splitTranscript} from "@/lib/text";
import {parseDialogue} from "@/lib/dialogue";
import {createMockWav,mergeWavFiles} from "@/lib/wav";
export const runtime="nodejs";
export const maxDuration=300;

export async function POST(request:NextRequest){
  if(!verifyStudioPassword(request.headers.get("x-studio-password")))return NextResponse.json({error:"Password studio tidak valid."},{status:401});
  try{
    const config=getStudioConfig(),body=await request.json() as {text?:string;credentialSlot?:number;provider?:string;voice?:string;teacherVoice?:string;studentVoice?:string;dialogue?:boolean};
    const text=typeof body.text==="string"?body.text.trim():"";
    if(!text)return NextResponse.json({error:"Naskah belum diisi."},{status:400});
    if(text.length>config.maxInputChars)return NextResponse.json({error:"Naskah melebihi batas "+config.maxInputChars+" karakter."},{status:413});
    const provider=body.provider==="kokoro"?"kokoro":body.provider==="mock"?"mock":config.providerMode;
    if(provider==="kokoro"&&!config.kokoroReady)return NextResponse.json({error:"Kokoro belum dikonfigurasi. Atur KOKORO_TTS_BASE_URL di environment server."},{status:423});
    if(provider==="gemini"&&(!config.enabled||!config.internalStudioOnly))return NextResponse.json({error:"Gemini belum diaktifkan; persetujuan kebijakan tetap menjadi prasyarat."},{status:423});
    const allowedVoices=new Set<string>(KOKORO_VOICES.map(v=>v.id));
    const voice=typeof body.voice==="string"&&allowedVoices.has(body.voice)?body.voice:config.voice;
    const teacherVoice=typeof body.teacherVoice==="string"&&allowedVoices.has(body.teacherVoice)?body.teacherVoice:voice;
    const studentVoice=typeof body.studentVoice==="string"&&allowedVoices.has(body.studentVoice)?body.studentVoice:"am_michael";
    const units=body.dialogue?parseDialogue(text,voice,teacherVoice,studentVoice):splitTranscript(text,config.segmentMaxChars).map(part=>({text:part,voice}));
    if(!units.length)return NextResponse.json({error:"Naskah kosong setelah validasi."},{status:400});
    if(units.length>config.maxSegments)return NextResponse.json({error:"Naskah menjadi "+units.length+" segmen; batas saat ini "+config.maxSegments+"."},{status:413});
    const started=Date.now();let wav:Buffer;
    if(provider==="mock")wav=createMockWav(Math.max(1,Math.min(8,units.length*1.4)));
    else if(provider==="kokoro"){
      const parts:Buffer[]=[];
      for(const unit of units)parts.push(await synthesizeKokoro(unit.text,unit.voice));
      wav=mergeWavFiles(parts,280);
    }else{
      const keys=getApiKeys(),slot=Number(body.credentialSlot??keys[0]?.slot),selected=keys.find(k=>k.slot===slot);
      if(!selected)return NextResponse.json({error:"Pilih nomor GOOGLE_API_KEY yang terkonfigurasi."},{status:400});
      const parts:Buffer[]=[];for(const unit of units)parts.push(await synthesizeGemini(unit.text,selected.key));
      wav=mergeWavFiles(parts,280);
    }
    const filename="cadas-voice-"+new Date().toISOString().replace(/[:.]/g,"-")+".wav";
    return new NextResponse(new Uint8Array(wav),{status:200,headers:{
      "Content-Type":"audio/wav","Content-Disposition":'attachment; filename="' + filename + '"',"Cache-Control":"no-store",
      "X-TTS-Provider":provider,"X-TTS-Model":provider==="kokoro"?(process.env.KOKORO_TTS_MODEL??"kokoro"):provider==="mock"?"mock-audio":config.model,
      "X-TTS-Voice":voice,"X-TTS-Segments":String(units.length),"X-TTS-Duration-Ms":String(Date.now()-started)
    }});
  }catch(error){
    const message=error instanceof Error?error.message:"Produksi audio gagal.",limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
    return NextResponse.json({error:limited?"Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project.":message},{status:limited?429:502});
  }
}
