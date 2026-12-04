import {describe,expect,it} from "vitest";
import {composeTimedWavFiles,createMockWav,mergeWavFiles,wavDurationMs,wrapPcmAsWav} from "../lib/wav";
describe("WAV utilities",()=>{
 it("creates and measures a valid RIFF/WAVE file",()=>{
  const wav=createMockWav(1);expect(wav.toString("ascii",0,4)).toBe("RIFF");expect(wav.toString("ascii",8,12)).toBe("WAVE");
  expect(wav.toString("ascii",36,40)).toBe("data");expect(wav.readUInt32LE(4)+8).toBe(wav.length);expect(Math.round(wavDurationMs(wav))).toBe(1000);
 });
 it("wraps raw 24 kHz PCM as WAV",()=>{
  const wav=wrapPcmAsWav(Buffer.alloc(24000*2));expect(wav.toString("ascii",0,4)).toBe("RIFF");expect(Math.round(wavDurationMs(wav))).toBe(1000);
 });
 it("merges same-format WAV segments with silence gaps",()=>{
  const a=createMockWav(.25),b=createMockWav(.5),m=mergeWavFiles([a,b],280);
  expect(m.readUInt32LE(4)+8).toBe(m.length);expect(Math.round(wavDurationMs(m))).toBe(1030);
 });
 it("places two clips on an absolute timeline with silence between",()=>{
  const a=createMockWav(1),b=createMockWav(1),m=composeTimedWavFiles([{startMs:0,wav:a},{startMs:10000,wav:b}],15000);
  expect(Math.round(wavDurationMs(m))).toBe(15000);expect(m.readUInt32LE(40)).toBe(15000*48);
 });
 it("rejects overlaps and clips past the timeline",()=>{
  expect(()=>composeTimedWavFiles([{startMs:0,wav:createMockWav(2)},{startMs:1000,wav:createMockWav(1)}],5000)).toThrow(/bertumpuk/i);
  expect(()=>composeTimedWavFiles([{startMs:4500,wav:createMockWav(1)}],5000)).toThrow(/melewati akhir/i);
 });
 it("rejects invalid and empty audio",()=>{expect(()=>mergeWavFiles([])).toThrow();expect(()=>mergeWavFiles([Buffer.from("nope")])).toThrow();});
});
