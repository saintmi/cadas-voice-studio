import {NextRequest,NextResponse} from "next/server";
import {getApiKeys,getStudioConfig,verifyStudioPassword} from "@/lib/config";
import {synthesizeGemini} from "@/lib/gemini";
import {groupSrtCues,parseSrt} from "@/lib/srt";
import {composeTimedWavFiles,createMockWav,wavDurationMs} from "@/lib/wav";

export const runtime="nodejs";
export const maxDuration=300;

export async function POST(request:NextRequest){
  if(!verifyStudioPassword(request.headers.get("x-studio-password")))return NextResponse.json({error:"Password studio tidak valid."},{status:401});
  try{
    const config=getStudioConfig(),body=await request.json() as {srtText?:string;credentialSlot?:number};
    const srtText=typeof body.srtText==="string"?body.srtText:"";
    if(!srtText.trim())return NextResponse.json({error:"Isi subtitle SRT belum diberikan."},{status:400});
    if(srtText.length>30000)return NextResponse.json({error:"File SRT terlalu panjang."},{status:413});
    const cues=parseSrt(srtText);if(cues.length>60)return NextResponse.json({error:"Maksimal 60 cue untuk satu job video."},{status:413});
    const groups=groupSrtCues(cues,8000);if(groups.length>12)return NextResponse.json({error:"SRT terpecah menjadi lebih dari 12 blok suara."},{status:413});
    const totalDurationMs=cues[cues.length-1].endMs,started=Date.now(),clips:Array<{startMs:number;wav:Buffer}>=[];
    if(config.providerMode==="mock"){
      for(const group of groups)clips.push({startMs:group.startMs,wav:createMockWav(1.5)});
    }else{
      if(!config.enabled||!config.internalStudioOnly)return NextResponse.json({error:"Gemini belum aktif. Atur TTS_PROVIDER=gemini, GEMINI_TTS_ENABLED=true, dan GEMINI_INTERNAL_STUDIO_ONLY=true. Flag internal-studio hanya membatasi pemanggilan API ke operator dewasa; bukan persetujuan hukum dari Google."},{status:423});
      const keys=getApiKeys(),slot=Number(body.credentialSlot??keys[0]?.slot),selected=keys.find(k=>k.slot===slot);
      if(!selected)return NextResponse.json({error:"Pilih nomor GOOGLE_API_KEY yang terkonfigurasi."},{status:400});
      for(const group of groups){
        const audio=await synthesizeGemini(group.text,selected.key);
        clips.push({startMs:group.startMs,wav:audio});
      }
    }
    const durations=clips.map(c=>Math.round(wavDurationMs(c.wav))),wav=composeTimedWavFiles(clips,totalDurationMs);
    return new NextResponse(new Uint8Array(wav),{
      status:200,
      headers:{
        "Content-Type":"audio/wav",
        "Content-Disposition":"attachment; filename=\"CADAS_H01_Narasi_Kore_Timeline.wav\"",
        "Cache-Control":"no-store",
        "X-TTS-Provider":config.providerMode,
        "X-TTS-Model":config.providerMode==="mock"?"mock-audio":config.model,
        "X-TTS-Voice":config.voice,
        "X-TTS-Cues":String(cues.length),
        "X-TTS-Groups":String(groups.length),
        "X-TTS-Durations-Ms":durations.join(","),
        "X-TTS-Total-Duration-Ms":String(totalDurationMs),
        "X-TTS-Generation-Duration-Ms":String(Date.now()-started)
      }
    });
  }catch(error){
    const message=error instanceof Error?error.message:"Produksi narasi video gagal.";
    const limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
    return NextResponse.json({error:limited?"Project terpilih mencapai batas kuota/rate limit. Job dihentikan tanpa berpindah project.":message},{status:limited?429:502});
  }
}
