export type SrtCue={startMs:number;endMs:number;text:string};
export type SrtGroup={startMs:number;endMs:number;text:string;cueCount:number};
function parseTimestamp(value:string):number{
  const m=/^(\d{1,2}):(\d{2}):(\d{2}),(\d{3})$/.exec(value.trim());
  if(!m)throw new Error("Format timestamp SRT tidak valid: "+value);
  const [,h,min,s,ms]=m;return (((+h*60 + +min)*60 + +s)*1000)+ +ms;
}
export function parseSrt(srt:string):SrtCue[]{
  const normalized=srt.replace(/\r/g,"").trim();if(!normalized)throw new Error("Isi file SRT masih kosong.");
  const cues:SrtCue[]=[];
  for(const block of normalized.split(/\n\s*\n/)){
    const lines=block.split("\n").map(x=>x.trim()).filter(Boolean),idx=lines.findIndex(x=>x.includes("-->"));
    if(idx<0)continue;
    const m=/^(\d{1,2}:\d{2}:\d{2},\d{3})\s+-->\s+(\d{1,2}:\d{2}:\d{2},\d{3})/.exec(lines[idx]);
    if(!m)throw new Error("Baris waktu SRT tidak valid: "+lines[idx]);
    const startMs=parseTimestamp(m[1]),endMs=parseTimestamp(m[2]),text=lines.slice(idx+1).join(" ").replace(/<[^>]+>/g,"").trim();
    if(!text)continue;if(endMs<=startMs)throw new Error("Durasi cue SRT harus lebih besar dari nol.");
    cues.push({startMs,endMs,text});
  }
  if(!cues.length)throw new Error("Tidak ditemukan cue narasi dalam file SRT.");
  cues.sort((a,b)=>a.startMs-b.startMs);return cues;
}
export function groupSrtCues(cues:SrtCue[],pauseThresholdMs=8000):SrtGroup[]{
  const groups:SrtGroup[]=[];
  for(const cue of cues){
    const current=groups[groups.length-1];
    if(!current||cue.startMs-current.endMs>=pauseThresholdMs)groups.push({startMs:cue.startMs,endMs:cue.endMs,text:cue.text,cueCount:1});
    else{current.endMs=cue.endMs;current.text+=" "+cue.text;current.cueCount++;}
  }
  return groups;
}
