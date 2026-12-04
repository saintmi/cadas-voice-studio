export function createMockWav(durationSeconds = 0.8, sampleRate = 24000): Buffer {
  const channels=1, bitsPerSample=16, samples=Math.max(1,Math.floor(durationSeconds*sampleRate));
  const dataSize=samples*channels*bitsPerSample/8, out=Buffer.alloc(44+dataSize);
  out.write("RIFF",0); out.writeUInt32LE(36+dataSize,4); out.write("WAVE",8); out.write("fmt ",12);
  out.writeUInt32LE(16,16); out.writeUInt16LE(1,20); out.writeUInt16LE(channels,22);
  out.writeUInt32LE(sampleRate,24); out.writeUInt32LE(sampleRate*channels*bitsPerSample/8,28);
  out.writeUInt16LE(channels*bitsPerSample/8,32); out.writeUInt16LE(bitsPerSample,34);
  out.write("data",36); out.writeUInt32LE(dataSize,40);
  for(let i=0;i<samples;i++) out.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*i/sampleRate)*4000),44+i*2);
  return out;
}

function buildWavFromParts(fmt:Buffer,data:Buffer):Buffer {
  const out=Buffer.alloc(12+8+fmt.length+8+data.length);
  out.write("RIFF",0); out.writeUInt32LE(out.length-8,4); out.write("WAVE",8); out.write("fmt ",12);
  out.writeUInt32LE(fmt.length,16); fmt.copy(out,20);
  const dh=20+fmt.length; out.write("data",dh); out.writeUInt32LE(data.length,dh+4); data.copy(out,dh+8);
  return out;
}
function getWavParts(wav:Buffer):{fmt:Buffer;data:Buffer} {
  if(wav.length<44||wav.toString("ascii",0,4)!=="RIFF"||wav.toString("ascii",8,12)!=="WAVE") throw new Error("Output audio bukan file WAV RIFF yang valid.");
  let offset=12,fmt:Buffer|undefined,data:Buffer|undefined;
  while(offset+8<=wav.length){
    const id=wav.toString("ascii",offset,offset+4),size=wav.readUInt32LE(offset+4),start=offset+8,end=start+size;
    if(end>wav.length) throw new Error("Chunk WAV terpotong.");
    if(id==="fmt ")fmt=wav.subarray(start,end); if(id==="data")data=wav.subarray(start,end);
    offset=end+(size%2);
  }
  if(!fmt||!data)throw new Error("Chunk fmt/data tidak ditemukan pada WAV.");
  return {fmt,data};
}
export function wrapPcmAsWav(pcm:Buffer,sampleRate=24000,channels=1,bitsPerSample=16):Buffer {
  const blockAlign=channels*bitsPerSample/8;
  if(pcm.length%blockAlign!==0)throw new Error("PCM audio memiliki ukuran sampel yang tidak utuh.");
  const fmt=Buffer.alloc(16);
  fmt.writeUInt16LE(1,0);fmt.writeUInt16LE(channels,2);fmt.writeUInt32LE(sampleRate,4);
  fmt.writeUInt32LE(sampleRate*blockAlign,8);fmt.writeUInt16LE(blockAlign,12);fmt.writeUInt16LE(bitsPerSample,14);
  return buildWavFromParts(fmt,pcm);
}
export function wavDurationMs(wav:Buffer):number {
  const {fmt,data}=getWavParts(wav),byteRate=fmt.length>=12?fmt.readUInt32LE(8):0;
  if(!byteRate)throw new Error("Byte rate WAV tidak valid.");
  return data.length/byteRate*1000;
}
export function mergeWavFiles(files:Buffer[],pauseMs=280):Buffer {
  if(!files.length)throw new Error("Tidak ada audio untuk digabung.");
  const parts=files.map(getWavParts),fmt=parts[0].fmt;
  for(const part of parts.slice(1))if(!part.fmt.equals(fmt))throw new Error("Format audio antarsegmen berbeda; penggabungan dibatalkan.");
  const byteRate=fmt.length>=12?fmt.readUInt32LE(8):0,blockAlign=fmt.length>=14?fmt.readUInt16LE(12):1;
  const pauseBytes=Math.max(0,Math.floor(byteRate*Math.max(0,pauseMs)/1000/blockAlign)*blockAlign),silence=Buffer.alloc(pauseBytes),chunks:Buffer[]=[];
  parts.forEach((part,i)=>{chunks.push(part.data);if(i<parts.length-1&&pauseBytes)chunks.push(silence);});
  return buildWavFromParts(fmt,Buffer.concat(chunks));
}
export type TimedWavClip={startMs:number;wav:Buffer};
export function composeTimedWavFiles(clips:TimedWavClip[],durationMs:number):Buffer {
  if(!clips.length)throw new Error("Tidak ada segmen audio untuk timeline.");
  if(!Number.isFinite(durationMs)||durationMs<=0)throw new Error("Durasi timeline tidak valid.");
  const sorted=[...clips].sort((a,b)=>a.startMs-b.startMs);
  const parsed=sorted.map(c=>{if(!Number.isFinite(c.startMs)||c.startMs<0)throw new Error("Waktu mulai segmen tidak valid.");return {startMs:c.startMs,...getWavParts(c.wav)};});
  const fmt=parsed[0].fmt;
  for(const p of parsed.slice(1))if(!p.fmt.equals(fmt))throw new Error("Format audio antarblok berbeda; timeline tidak dapat digabung.");
  const sampleRate=fmt.length>=12?fmt.readUInt32LE(4):0,blockAlign=fmt.length>=14?fmt.readUInt16LE(12):0,byteRate=fmt.length>=12?fmt.readUInt32LE(8):0;
  if(!sampleRate||!blockAlign||!byteRate)throw new Error("Format PCM WAV tidak didukung.");
  const data=Buffer.alloc(Math.ceil(durationMs*sampleRate/1000)*blockAlign);let previousEnd=0;
  for(const clip of parsed){
    const offset=Math.round(clip.startMs*sampleRate/1000)*blockAlign,end=offset+clip.data.length;
    if(offset<previousEnd)throw new Error("Narasi saling bertumpuk sekitar "+Math.ceil((previousEnd-offset)/byteRate*1000)+" ms. Perlu dipercepat atau waktu blok disesuaikan.");
    if(end>data.length)throw new Error("Narasi melewati akhir video sekitar "+Math.ceil((end-data.length)/byteRate*1000)+" ms.");
    clip.data.copy(data,offset);previousEnd=end;
  }
  return buildWavFromParts(fmt,data);
}
