import {NextRequest,NextResponse} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import {getApiKeys,getStudioConfig,isGeminiTtsModel,isGeminiTtsVoice} from "@/lib/config";
import {isAuthorizedStudioRequest} from "@/lib/auth";
import {synthesizeGemini} from "@/lib/gemini";
import {splitTranscript} from "@/lib/text";
import {createMockWav,mergeWavFiles} from "@/lib/wav";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(request:NextRequest){
  if(!isAuthorizedStudioRequest(request))return NextResponse.json({error:"Akses studio tidak sah."},{status:401});
  try{
    const config=getStudioConfig(),body=await request.json() as {text?:string;credentialSlot?:number;model?:string;voice?:string},text=typeof body.text==="string"?body.text.trim():"";
    if(!text)return NextResponse.json({error:"Naskah belum diisi."},{status:400});
    if(text.length>config.maxInputChars)return NextResponse.json({error:"Naskah melebihi batas "+config.maxInputChars+" karakter."},{status:413});
    if(body.model!==undefined&&!isGeminiTtsModel(body.model))return NextResponse.json({error:"Model Gemini TTS tidak didukung."},{status:400});
    if(body.voice!==undefined&&!isGeminiTtsVoice(body.voice))return NextResponse.json({error:"Voice Gemini TTS tidak didukung."},{status:400});
    const model=body.model??config.model,voice=body.voice??config.voice;
    const segments=splitTranscript(text,config.segmentMaxChars);
    if(!segments.length)return NextResponse.json({error:"Naskah kosong setelah validasi."},{status:400});
    if(segments.length>config.maxSegments)return NextResponse.json({error:"Naskah menjadi "+segments.length+" segmen; batas saat ini "+config.maxSegments+"."},{status:413});
    const started=Date.now();let wav:Buffer;
    if(config.providerMode==="mock")wav=createMockWav(Math.max(1,Math.min(8,segments.length*1.4)));
    else{
      if(!config.enabled||!config.internalStudioOnly||!config.policyApproved)return NextResponse.json({error:"Gemini terkunci. Pastikan TTS aktif, studio internal, dan GEMINI_POLICY_APPROVED=true."},{status:423});
      const keys=getApiKeys(),slot=Number(body.credentialSlot??keys[0]?.slot),selected=keys.find(k=>k.slot===slot);
      if(!selected)return NextResponse.json({error:"Pilih nomor GOOGLE_API_KEY yang terkonfigurasi."},{status:400});
      const parts:Buffer[]=[];for(const segment of segments)parts.push(await synthesizeGemini(segment,selected.key,undefined,model,voice));
      wav=mergeWavFiles(parts,280);
    }
    const assetId=randomUUID(),checksum=createHash("sha256").update(wav).digest("hex");
    const filename="cadas-voice-"+assetId.slice(0,8)+".wav";
    return new NextResponse(new Uint8Array(wav),{status:200,headers:{
      "Content-Type":"audio/wav","Content-Length":String(wav.length),"Content-Disposition":'attachment; filename="' + filename + '"',"Cache-Control":"no-store",
      "X-CADAS-Asset-Id":assetId,"X-CADAS-Asset-Filename":filename,"X-CADAS-Asset-Sha256":checksum,"X-CADAS-Asset-Status":"generated",
      "X-TTS-Provider":config.providerMode,"X-TTS-Model":config.providerMode==="mock"?"mock-audio":model,
      "X-TTS-Voice":voice,"X-TTS-Segments":String(segments.length),"X-TTS-Duration-Ms":String(Date.now()-started)
    }});
  }catch(error){
    const message=error instanceof Error?error.message:"Produksi audio gagal.",limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
    return NextResponse.json({error:limited?"Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project.":message},{status:limited?429:502});
  }
}
