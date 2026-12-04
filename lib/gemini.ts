import { getStudioConfig } from "@/lib/config";
import { wrapPcmAsWav } from "@/lib/wav";

type AudioContent={type?:string;data?:string;mime_type?:string;mimeType?:string};
type InteractionsResponse={output_audio?:AudioContent;steps?:Array<{type?:string;content?:AudioContent[]}>;error?:{message?:string}};

export async function synthesizeGemini(text:string,apiKey:string):Promise<Buffer>{
  const config=getStudioConfig();
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
    method:"POST",
    headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},
    body:JSON.stringify({
      model:config.model,
      input:[{type:"user_input",content:[{type:"text",text,annotations:[{type:"speech_metadata",style:"Narasi pembelajaran Bahasa Indonesia. Suara Kore yang hangat, jelas, alami, bersahabat, artikulasi tegas, tempo sedang, dan jeda wajar. Ucapkan naskah persis seperti tertulis; jangan menerjemahkan, meringkas, menambah, atau menghilangkan kata."}]}]}],
      response_format:{type:"audio",mime_type:"audio/wav"},
      generation_config:{speech_config:[{voice:config.voice}]}
    })
  });
  if(!response.ok){const detail=await response.text();throw new Error("Google Gemini API "+response.status+": "+detail.slice(0,1200));}
  const result=await response.json() as InteractionsResponse;
  const fallback=(result.steps??[]).filter(s=>s.type==="model_output").flatMap(s=>s.content??[]).find(c=>c.type==="audio"&&c.data);
  const part=result.output_audio?.data?result.output_audio:fallback;
  if(!part?.data)throw new Error("Gemini menyelesaikan respons tanpa payload audio. Segmen tidak diekspor.");
  const audio=Buffer.from(part.data,"base64");
  if(audio.length>=44&&audio.toString("ascii",0,4)==="RIFF"&&audio.toString("ascii",8,12)==="WAVE")return audio;
  const mime=(part.mime_type??part.mimeType??"audio/l16").toLowerCase();
  if(mime.includes("l16")||mime.includes("pcm")||mime==="audio/wav")return wrapPcmAsWav(audio,24000,1,16);
  throw new Error("Format audio Gemini tidak dikenali ("+mime+"); ekspor dibatalkan.");
}
