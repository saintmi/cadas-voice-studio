import {NextRequest,NextResponse} from "next/server";
import {getApiKeys,getStudioConfig,verifyStudioPassword,KOKORO_VOICES} from "@/lib/config";
import {synthesizeGemini} from "@/lib/gemini";
import {synthesizeKokoro} from "@/lib/kokoro";
import {groupSrtCues,parseSrt} from "@/lib/srt";
import {composeTimedWavFiles,createMockWav,wavDurationMs} from "@/lib/wav";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(request:NextRequest){
 if(!verifyStudioPassword(request.headers.get("x-studio-password")))return NextResponse.json({error:"Password studio tidak valid."},{status:401});
 try{
  const config=getStudioConfig(),body=await request.json() as {srtText?:string;credentialSlot?:number;provider?:string;voice?:string};
  const srtText=typeof body.srtText==="string"?body.srtText:"";
  if(!srtText.trim())return NextResponse.json({error:"Isi subtitle SRT belum diberikan."},{status:400});
  if(srtText.length>30000)return NextResponse.json({error:"File SRT terlalu panjang."},{status:413});
  const provider=body.provider==="kokoro"?"kokoro":body.provider==="mock"?"mock":config.providerMode;
  if(provider==="kokoro"&&!config.kokoroReady)return NextResponse.json({error:"Kokoro belum dikonfigurasi. Atur KOKORO_TTS_BASE_URL."},{status:423});
  if(provider==="gemini"&&(!config.enabled||!config.internalStudioOnly))return NextResponse.json({error:"Gemini belum aktif karena persyaratan kebijakan belum diklarifikasi."},{status:423});
  const voice=typeof body.voice==="string"&&KOKORO_VOICES.some(v=>v.id===body.voice)?body.voice:config.voice;
  const cues=parseSrt(srtText);if(cues.length>60)return NextResponse.json({error:"Maksimal 60 cue untuk satu job video."},{status:413});
  const groups=groupSrtCues(cues,8000);if(groups.length>12)return NextResponse.json({error:"SRT terpecah menjadi lebih dari 12 blok suara."},{status:413});
  const totalDurationMs=cues[cues.length-1].endMs,started=Date.now(),clips:Array<{startMs:number;wav:Buffer}>=[];
  if(provider==="mock"){
   for(const group of groups)clips.push({startMs:group.startMs,wav:createMockWav(Math.min(1.5,(group.endMs-group.startMs)/1000))});
  }else{
   let selected:{key:string}|undefined;
   if(provider==="gemini"){
    const keys=getApiKeys(),slot=Number(body.credentialSlot??keys[0]?.slot);selected=keys.find(k=>k.slot===slot);
    if(!selected)return NextResponse.json({error:"Pilih nomor GOOGLE_API_KEY yang terkonfigurasi."},{status:400});
   }
   for(const group of groups){
    const maxSpeechMs=group.endMs-group.startMs-150;
    let wav=provider==="kokoro"?await synthesizeKokoro(group.text,voice):await synthesizeGemini(group.text,selected!.key);
    let duration=wavDurationMs(wav);
    if(duration>maxSpeechMs){
     wav=provider==="kokoro"?await synthesizeKokoro(group.text,voice,1.15):await synthesizeGemini(group.text,selected!.key,"Speak slightly faster than a typical classroom narration, still warm and very clearly articulated. Fit the complete narration within "+Math.floor(maxSpeechMs/1000)+" seconds without skipping any words.");
     duration=wavDurationMs(wav);
    }
    if(duration>maxSpeechMs)throw new Error("Blok subtitle "+group.startMs+"–"+group.endMs+" ms masih terlalu panjang ("+Math.ceil(duration/1000)+" detik) untuk mempertahankan jeda latihan. Audio tidak dipotong otomatis.");
    clips.push({startMs:group.startMs,wav});
   }
  }
  const durations=clips.map(c=>Math.round(wavDurationMs(c.wav))),wav=composeTimedWavFiles(clips,totalDurationMs);
  return new NextResponse(new Uint8Array(wav),{status:200,headers:{
   "Content-Type":"audio/wav","Content-Disposition":"attachment; filename=\\"CADAS_Voiceover_Timeline.wav\\"","Cache-Control":"no-store",
   "X-TTS-Provider":provider,"X-TTS-Model":provider==="kokoro"?(process.env.KOKORO_TTS_MODEL??"kokoro"):provider==="mock"?"mock-audio":config.model,
   "X-TTS-Voice":voice,"X-TTS-Cues":String(cues.length),"X-TTS-Groups":String(groups.length),
   "X-TTS-Durations-Ms":durations.join(","),"X-TTS-Total-Duration-Ms":String(totalDurationMs),"X-TTS-Generation-Duration-Ms":String(Date.now()-started)
  }});
 }catch(error){
  const message=error instanceof Error?error.message:"Produksi narasi video gagal.",limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
  return NextResponse.json({error:limited?"Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project.":message},{status:limited?429:502});
 }
}
