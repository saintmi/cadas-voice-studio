import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { put } from "@vercel/blob";
import { getApiKeys, getStudioConfig } from "@/lib/config";
import { synthesizeGemini } from "@/lib/gemini";
import { groupSrtCues, parseSrt } from "@/lib/srt";
import { composeTimedWavFiles, wavDurationMs } from "@/lib/wav";

export const runtime = "nodejs";
export const maxDuration = 300;

function tokenMatches(candidate: string | null, expected: string): boolean {
  if (!candidate) return false;
  const a=Buffer.from(candidate,"utf8"), b=Buffer.from(expected,"utf8");
  return a.length===b.length && timingSafeEqual(a,b);
}

export async function GET(request: NextRequest) {
  const expected=process.env.H01_VOICEOVER_JOB_TOKEN ?? "";
  const params=request.nextUrl.searchParams;
  if (!expected || !tokenMatches(params.get("token"),expected)) {
    return NextResponse.json({error:"Unauthorized."},{status:401});
  }
  try {
    const config=getStudioConfig();
    if(config.providerMode!=="gemini" || !config.enabled || !config.internalStudioOnly) {
      return NextResponse.json({error:"Gemini voice production is not enabled for the adult-operated internal studio."},{status:423});
    }
    const encoded=params.get("srtz");
    if(!encoded || encoded.length>8000) return NextResponse.json({error:"Compressed SRT payload missing or too large."},{status:400});
    const packed=Buffer.from(encoded.replace(/-/g,"+").replace(/_/g,"/"),"base64");
    const srtText=gunzipSync(packed).toString("utf8");
    if(srtText.length>12000) return NextResponse.json({error:"Expanded SRT payload is too large."},{status:413});
    const cues=parseSrt(srtText);
    if(cues.length>60) return NextResponse.json({error:"Too many subtitle cues."},{status:413});
    const groups=groupSrtCues(cues,8000);
    if(groups.length>12) return NextResponse.json({error:"Too many narration blocks."},{status:413});
    const keys=getApiKeys();
    const slot=Number(params.get("slot") ?? keys[0]?.slot);
    const selected=keys.find(key=>key.slot===slot);
    if(!selected) return NextResponse.json({error:"Selected Google AI Studio key slot is not configured."},{status:400});

    const clips:Array<{startMs:number;wav:Buffer}>=[];
    for(const group of groups) {
      const wav=await synthesizeGemini(group.text,selected.key);
      clips.push({startMs:group.startMs,wav});
    }
    const totalDurationMs=cues[cues.length-1].endMs;
    const timeline=composeTimedWavFiles(clips,totalDurationMs);
    const pathname="cadas-h01-audio/CADAS_H01_Narasi_Kore_Timeline_"+Date.now()+".wav";
    const blob=await put(pathname,timeline,{
      access:"public",
      contentType:"audio/wav",
      addRandomSuffix:true,
      multipart:true,
      cacheControlMaxAge:3600
    });

    return NextResponse.json({
      ok:true,
      url:blob.url,
      downloadUrl:blob.downloadUrl,
      pathname:blob.pathname,
      bytes:timeline.length,
      provider:"gemini",
      model:config.model,
      voice:config.voice,
      credentialSlot:slot,
      cueCount:cues.length,
      groupCount:groups.length,
      groupDurationsMs:clips.map(clip=>Math.round(wavDurationMs(clip.wav))),
      timelineDurationMs:Math.round(wavDurationMs(timeline)),
      silentPauseThresholdMs:8000
    });
  } catch(error) {
    const message=error instanceof Error?error.message:"H01 voiceover export failed.";
    const limited=/429|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(message);
    return NextResponse.json({error:limited?"The selected Google project reached its rate limit or quota. No other project was used.":message},{status:limited?429:502});
  }
}
