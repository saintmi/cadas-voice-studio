import { afterEach, describe, expect, it, vi } from "vitest";
import { synthesizeKokoro } from "../lib/kokoro";

function wavFixture(): Buffer {
  const out=Buffer.alloc(46);
  out.write("RIFF",0);out.writeUInt32LE(38,4);out.write("WAVE",8);
  out.write("fmt ",12);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);
  out.writeUInt16LE(1,22);out.writeUInt32LE(24000,24);out.writeUInt32LE(48000,28);
  out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write("data",36);out.writeUInt32LE(2,40);
  out.writeInt16LE(0,44);return out;
}
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});

describe("Kokoro TTS adapter",()=>{
  it("sends a server-side request with the selected voice and returns validated WAV",async()=>{
    vi.stubEnv("KOKORO_TTS_BASE_URL","https://tts.example.test/");
    vi.stubEnv("KOKORO_TTS_API_KEY","secret-test-token");
    const audio=wavFixture();
    const fetchMock=vi.fn().mockResolvedValue({ok:true,arrayBuffer:async()=>audio.buffer.slice(audio.byteOffset,audio.byteOffset+audio.byteLength)});
    vi.stubGlobal("fetch",fetchMock);
    const result=await synthesizeKokoro("Good morning!","bf_emma");
    expect(result.equals(audio)).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url,options]=fetchMock.mock.calls[0];
    expect(url).toBe("https://tts.example.test/v1/audio/speech");
    expect(options.headers.Authorization).toBe("Bearer secret-test-token");
    expect(JSON.parse(options.body)).toMatchObject({input:"Good morning!",voice:"bf_emma",response_format:"wav",speed:1});
  });

  it("rejects a response that is not a WAV file",async()=>{
    vi.stubEnv("KOKORO_TTS_BASE_URL","https://tts.example.test");
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,arrayBuffer:async()=>Buffer.from("not audio").buffer}));
    await expect(synthesizeKokoro("Hello","af_heart")).rejects.toThrow(/bukan WAV RIFF valid/i);
  });

  it("surfaces inference service errors without pretending audio was created",async()=>{
    vi.stubEnv("KOKORO_TTS_BASE_URL","https://tts.example.test");
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:false,status:503,text:async()=>"service unavailable"}));
    await expect(synthesizeKokoro("Hello","af_heart")).rejects.toThrow(/Kokoro TTS API 503/);
  });
});
