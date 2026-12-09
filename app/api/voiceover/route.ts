import {NextRequest,NextResponse} from "next/server";
import {createHash,randomUUID} from "node:crypto";
import {getApiKeys,getStudioConfig,isGeminiTtsModel,isGeminiTtsVoice} from "@/lib/config";
import {isAuthorizedStudioRequest} from "@/lib/auth";
import {synthesizeGemini} from "@/lib/gemini";
import {groupSrtCues,parseSrt} from "@/lib/srt";
import {composeTimedWavFiles,createMockWav,wavDurationMs} from "@/lib/wav";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(request:NextRequest){
 if(!isAuthorizedStudioRequest(request))return NextResponse.json({error:"Akses studio tidak sah."},{status:401});
 try{
  const config=getStudioConfig(),body=await request.json() as {srtText?:string;credentialSlot?:number;model?:string;voice?:string};
  const srtText=typeof body.srtText==="string"?body.srtText:"";
  if(!srtText.trim())return NextResponse.json({error:"Isi subtitle SRT belum diberikan."},{status:400});
  if(srtText.length>30000)return NextResponse.json({error:"File SRT terlalu panjang."},{status:413});
  if(body.model!==undefined&&!isGeminiTtsModel(body.model))return NextResponse.json({error:"Model Gemini TTS tidak didukung."},{status:400});
  if(body.voice!==undefined&&!isGeminiTtsVoice(body.voice))return NextResponse.json({error:"Voice Gemini TTS tidak didukung."},{status:400});
  const model=body.model??config.model,voice=body.voice??config.voice;
  const cues=parseSrt(srtText);if(cues.length>60)return NextResponse.json({error:"Maksimal 60 cue untuk satu job video."},{status:413});
  const groups=groupSrtCues(cues,8000);if(groups.length>12)return NextResponse.json({error:"SRT terpecah menjadi lebih dari 12 blok suara."},{status:413});
  const totalDurationMs=cues[cues.length-1].endMs,started=Date.now(),clips:Array<{startMs:number;wav:Buffer}>=[];
  if(config.providerMode==="mock"){
   for(const group of groups)clips.push({startMs:group.startMs,wav:createMockWav(Math.min(1.5,(group.endMs-group.startMs)/1000))});
  }else{
   if(!config.enabled||!config.internalStudioOnly||!config.policyApproved)return NextResponse.json({error:"Gemini terkunci. Pastikan TTS aktif, studio internal, dan GEMINI_POLICY_APPROVED=true."},{status:423});
   const keys=getApiKeys(),slot=Number(body.credentialSlot??keys[0]?.slot),selected=keys.find(k=>k.slot===slot);
   if(!selected)return NextResponse.json({error:"Pilih nomor GOOGLE_API_KEY yang terkonfigurasi."},{status:400});
   for(const group of groups){
    const maxSpeechMs=group.endMs-group.startMs-150;
    let wav=await synthesizeGemini(group.text,selected.key,undefined,model,voice);
    let duration=wavDurationMs(wav);
    if(duration>maxSpeechMs){
     wav=await synthesizeGemini(group.text,selected.key,"Speak slightly faster than a typical classroom narration, still warm and very clearly articulated. Fit the complete narration within "+Math.floor(maxSpeechMs/1000)+" seconds without skipping any words.",model,voice);
     duration=wavDurationMs(wav);
    }
    if(duration>maxSpeechMs)throw new Error("Blok subtitle "+group.startMs+"–"+group.endMs+" ms masih terlalu panjang ("+Math.ceil(duration/1000)+" detik) untuk mempertahankan jeda latihan. Audio tidak dipotong otomatis.");
    clips.push({startMs:group.startMs,wav});
   }
  }
  const durations=clips.map(c=>Math.round(wavDurationMs(c.wav))),wav=composeTimedWavFiles(clips,totalDurationMs);
  const assetId=randomUUID(),checksum=createHash("sha256").update(wav).digest("hex");
  const filename="CADAS_Voiceover_Timeline_"+assetId.slice(0,8)+".wav";
  return new NextResponse(new Uint8Array(wav),{status:200,headers:{
   "Content-Type":"audio/wav","Content-Length":String(wav.length),"Content-Disposition":'attachment; filename="'+filename+'"',"Cache-Control":"no-store",
   "X-CADAS-Asset-Id":assetId,"X-CADAS-Asset-Filename":filename,"X-CADAS-Asset-Sha256":checksum,"X-CADAS-Asset-Status":"generated",
   "X-TTS-Provider":config.providerMode,"X-TTS-Model":config.providerMode==="mock"?"mock-audio":model,
   "X-TTS-Voice":voice,"X-TTS-Cues":String(cues.length),"X-TTS-Groups":String(groups.length),
   "X-TTS-Durations-Ms":durations.join(","),"X-TTS-Total-Duration-Ms":String(totalDurationMs),"X-TTS-Generation-Duration-Ms":String(Date.now()-started)
  }});
 }catch(error){
  const message=error instanceof Error?error.message:"Produksi narasi video gagal.",limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
  return NextResponse.json({error:limited?"Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project.":message},{status:limited?429:502});
 }
}
