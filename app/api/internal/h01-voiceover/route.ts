import {NextRequest,NextResponse} from "next/server";
import {timingSafeEqual} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {put} from "@vercel/blob";
import {getApiKeys,getStudioConfig} from "@/lib/config";
import {synthesizeGemini} from "@/lib/gemini";
import {groupSrtCues,parseSrt} from "@/lib/srt";
import {composeTimedWavFiles,wavDurationMs} from "@/lib/wav";
export const runtime="nodejs";
export const maxDuration=300;
function tokenMatches(candidate:string|null,expected:string):boolean{
 if(!candidate)return false;const a=Buffer.from(candidate,"utf8"),b=Buffer.from(expected,"utf8");
 return a.length===b.length&&timingSafeEqual(a,b);
}
export async function GET(request:NextRequest){
 const expected=process.env.H01_VOICEOVER_JOB_TOKEN??"",params=request.nextUrl.searchParams;
 if(!expected||!tokenMatches(params.get("token"),expected))return NextResponse.json({error:"Unauthorized."},{status:401});
 try{
  const config=getStudioConfig();
  if(config.providerMode!=="gemini"||!config.enabled||!config.internalStudioOnly)return NextResponse.json({error:"Gemini voice production is not enabled for the adult-operated internal studio."},{status:423});
  const encoded=params.get("srtz");if(!encoded||encoded.length>8000)return NextResponse.json({error:"Compressed SRT payload missing or too large."},{status:400});
  const packed=Buffer.from(encoded.replace(/-/g,"+").replace(/_/g,"/"),"base64"),srtText=gunzipSync(packed).toString("utf8");
  if(srtText.length>12000)return NextResponse.json({error:"Expanded SRT payload is too large."},{status:413});
  const cues=parseSrt(srtText);if(cues.length>60)return NextResponse.json({error:"Too many subtitle cues."},{status:413});
  const groups=groupSrtCues(cues,8000);if(groups.length>12)return NextResponse.json({error:"Too many narration blocks."},{status:413});
  const keys=getApiKeys(),slot=Number(params.get("slot")??keys[0]?.slot),selected=keys.find(k=>k.slot===slot);
  if(!selected)return NextResponse.json({error:"Selected Google AI Studio key slot is not configured."},{status:400});
  const clips:Array<{startMs:number;wav:Buffer}>=[];
  for(const group of groups){
   const maxSpeechMs=group.endMs-group.startMs-150;
   let wav=await synthesizeGemini(group.text,selected.key);
   let duration=wavDurationMs(wav);
   if(duration>maxSpeechMs){
    wav=await synthesizeGemini(group.text,selected.key,"Speak slightly faster than a typical classroom narration, still warm and very clearly articulated. Fit the complete narration within "+Math.floor(maxSpeechMs/1000)+" seconds without skipping any words.");
    duration=wavDurationMs(wav);
   }
   if(duration>maxSpeechMs)throw new Error("Block "+group.startMs+"–"+group.endMs+" ms remains too long ("+Math.ceil(duration/1000)+" sec) to preserve its full silent pause. Audio will not be cut.");
   clips.push({startMs:group.startMs,wav});
  }
  const totalDurationMs=cues[cues.length-1].endMs,timeline=composeTimedWavFiles(clips,totalDurationMs);
  const blob=await put("cadas-h01-audio/CADAS_H01_Narasi_Kore_Timeline_"+Date.now()+".wav",timeline,{
   access:"public",contentType:"audio/wav",addRandomSuffix:true,multipart:true,cacheControlMaxAge:3600
  });
  return NextResponse.json({
   ok:true,url:blob.url,downloadUrl:blob.downloadUrl,pathname:blob.pathname,bytes:timeline.length,
   provider:"gemini",model:config.model,voice:config.voice,credentialSlot:slot,
   cueCount:cues.length,groupCount:groups.length,
   groupDurationsMs:clips.map(c=>Math.round(wavDurationMs(c.wav))),
   groupWindowsMs:groups.map(g=>g.endMs-g.startMs),
   timelineDurationMs:Math.round(wavDurationMs(timeline)),silentPauseThresholdMs:8000
  });
 }catch(error){
  const message=error instanceof Error?error.message:"H01 voiceover export failed.",limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
  return NextResponse.json({error:limited?"The selected Google project reached its rate limit or quota. No other project was used.":message},{status:limited?429:502});
 }
}
