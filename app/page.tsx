"use client";
import { useEffect, useState } from "react";
type ModelOption={id:string;label:string;description:string};type VoiceOption={id:string;style:string};type StudioStatus={provider:"mock"|"gemini";model:string;voice:string;language:string;keyCount:number;keySlots:number[];geminiReady:boolean;enabled:boolean;internalStudioOnly:boolean;message:string;models:ModelOption[];voices:VoiceOption[]};
export default function Home(){
 const [password,setPassword]=useState("");const [passwordVisible,setPasswordVisible]=useState(false);
 const [connected,setConnected]=useState(false);const [status,setStatus]=useState<StudioStatus|null>(null);
 const [credentialSlot,setCredentialSlot]=useState(1);const [selectedModel,setSelectedModel]=useState("gemini-3.8-flash-lite-tts");const [selectedVoice,setSelectedVoice]=useState("Charon");const [text,setText]=useState("");const [srtText,setSrtText]=useState("");
 const [busy,setBusy]=useState(false);const [voiceoverBusy,setVoiceoverBusy]=useState(false);
 const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [audioUrl,setAudioUrl]=useState("");const [audioName,setAudioName]=useState("cadas-voice.wav");
 const [voiceoverUrl,setVoiceoverUrl]=useState("");const [voiceoverName,setVoiceoverName]=useState("CADAS_H01_Narasi_Charon_Timeline.wav");

 async function connect(){
  setError("");
  try{
   const response=await fetch("/api/status",{headers:{"x-studio-password":password}});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Tidak dapat masuk ke studio.");
   setStatus(data);setCredentialSlot(data.keySlots?.[0]??1);const savedModel=localStorage.getItem("cadas-voice-model");const savedVoice=localStorage.getItem("cadas-voice-voice");const rememberedModel=data.models?.find((item:ModelOption)=>item.id===savedModel)?.id;const rememberedVoice=data.voices?.find((item:VoiceOption)=>item.id===savedVoice)?.id;setSelectedModel(rememberedModel??data.model);setSelectedVoice(rememberedVoice??data.voice);setConnected(true);setNotice(data.message);
  }catch(e){setError(e instanceof Error?e.message:"Tidak dapat masuk ke studio.");}
 }
 useEffect(()=>{if(connected){localStorage.setItem("cadas-voice-model",selectedModel);localStorage.setItem("cadas-voice-voice",selectedVoice);}},[connected,selectedModel,selectedVoice]);
 async function generate(){
  setBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/tts",{method:"POST",headers:{"Content-Type":"application/json","x-studio-password":password},body:JSON.stringify({text,credentialSlot,model:selectedModel,voice:selectedVoice})});
   if(!response.ok){const data=await response.json();throw new Error(data.error||"Produksi audio gagal.");}
   const blob=await response.blob();if(!blob.size||blob.type!=="audio/wav")throw new Error("Hasil bukan WAV yang valid.");
   if(audioUrl)URL.revokeObjectURL(audioUrl);setAudioUrl(URL.createObjectURL(blob));
   const match=(response.headers.get("content-disposition")||"").match(/filename="([^"]+)"/);
   setAudioName(match?.[1]||"cadas-voice.wav");
   setNotice("Audio selesai dibuat: "+blob.size.toLocaleString("id-ID")+" byte, "+(response.headers.get("x-tts-segments")||"?")+" segmen.");
  }catch(e){setError(e instanceof Error?e.message:"Produksi audio gagal.");}finally{setBusy(false);}
 }
 async function generateVoiceover(){
  setVoiceoverBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/voiceover",{method:"POST",headers:{"Content-Type":"application/json","x-studio-password":password},body:JSON.stringify({srtText,credentialSlot,model:selectedModel,voice:selectedVoice})});
   if(!response.ok){const data=await response.json();throw new Error(data.error||"Produksi voiceover gagal.");}
   const blob=await response.blob();if(!blob.size||blob.type!=="audio/wav")throw new Error("Hasil voiceover bukan WAV yang valid.");
   if(voiceoverUrl)URL.revokeObjectURL(voiceoverUrl);setVoiceoverUrl(URL.createObjectURL(blob));
   setVoiceoverName("CADAS_Voiceover_Timeline.wav");
   setNotice("Voiceover selesai: "+blob.size.toLocaleString("id-ID")+" byte · "+(response.headers.get("x-tts-cues")||"?")+" subtitle · "+(response.headers.get("x-tts-groups")||"?")+" blok narasi.");
  }catch(e){setError(e instanceof Error?e.message:"Produksi voiceover gagal.");}finally{setVoiceoverBusy(false);}
 }

 if(!connected)return <main className="wrap"><div className="panel login">
  <div className="brand"><div className="logo">C</div><div><div className="eyebrow">INTERNAL PRODUCTION TOOL</div><b>CADAS Voice Studio</b></div></div>
  <h1 className="title">Studio produksi suara.</h1>
  <p className="sub">Masuk sebagai operator dewasa untuk membuat narasi, memeriksa audio, dan mengunduh hasil produksi.</p>
  <div className="field"><label htmlFor="studio-password">Password operator</label><div className="password-wrap">
   <input id="studio-password" type={passwordVisible?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==="Enter"&&connect()} placeholder="Masukkan password studio" autoComplete="current-password"/>
   <button className="password-toggle" type="button" onClick={()=>setPasswordVisible(v=>!v)} aria-label={passwordVisible?"Sembunyikan password":"Tampilkan password"} aria-pressed={passwordVisible}>{passwordVisible?"Sembunyikan":"Tampilkan"}</button>
  </div></div>
  <button className="btn" onClick={connect}>Masuk studio</button>
  {error&&<p className="notice error" style={{marginTop:14}}>{error}</p>}
  <p className="foot">API key hanya digunakan di server. Jangan bagikan akses studio kepada siswa.</p>
 </div></main>;

 const count=text.length;const segments=Math.max(1,Math.ceil(count/3500));
 return <main className="wrap">
  <header className="top"><div className="brand"><div className="logo">C</div><div><div className="eyebrow">CADAS · CONTENT PRODUCTION</div><div style={{fontWeight:800,fontSize:20}}>Voice Studio</div></div></div>
   <span className="status">{status?.provider==="mock"?"SIMULATION MODE":status?.geminiReady?"GEMINI READY":"API KEY NEEDED"}</span>
  </header>
  <div style={{marginBottom:24}}><h1 className="title">Buat narasi yang siap dipakai.</h1><p className="sub">Produksi audio untuk video penjelasan, materi HTML, instruksi, dan konten pembelajaran CADAS.</p></div>
  {status?.provider==="gemini"&&!status.geminiReady&&<div className="notice warning">Gemini belum dapat digunakan. {status.message}</div>}
  {status?.provider==="mock"&&<div className="notice warning">Mode simulasi aktif. Audio yang dibuat berupa nada uji, bukan suara Gemini.</div>}
  {status?.provider==="gemini"&&status.internalStudioOnly&&<div className="notice warning">Panggilan Gemini dibatasi untuk operator dewasa melalui studio internal; siswa tidak mengakses API atau mengirim data. Flag ini bukan persetujuan hukum khusus Google mengenai distribusi aset audio pada materi anak.</div>}
  {notice&&<div className="notice">{notice}</div>}{error&&<div className="notice error">{error}</div>}

  <section className="panel" style={{marginBottom:20}}>
   <h2>01 · Voiceover video dari subtitle SRT</h2>
   <p className="hint">Unggah file SRT. Studio mengelompokkan dialog di sekitar jeda, menghasilkan suara per blok, lalu menempatkannya pada timestamp video. Jeda latihan tetap hening.</p>
   <div className="field"><label>Unggah subtitle SRT</label><input type="file" accept=".srt,.txt" onChange={async e=>{const file=e.target.files?.[0];if(file)setSrtText(await file.text());}}/></div>
   <div className="field"><label>Isi subtitle SRT</label><textarea className="srt-area" value={srtText} onChange={e=>setSrtText(e.target.value)} placeholder={"1\n00:00:00,000 --> 00:00:14,000\nHalo, teman-teman...\n\n2\n00:00:14,000 --> 00:00:30,000\n..."}/></div>
   <div className="actions">
    <button className="btn" onClick={generateVoiceover} disabled={voiceoverBusy||!srtText.trim()||!status?.enabled}>{voiceoverBusy?"Memproduksi voiceover…":"▶ Produksi voiceover video"}</button>
    <button className="btn ghost" onClick={()=>{setSrtText("");setError("");setNotice("");}}>Bersihkan SRT</button>
   </div>
   {voiceoverUrl&&<div style={{marginTop:22}}><h2>Hasil voiceover <span className="pill">WAV · timeline asli</span></h2>
    <audio className="audio" controls src={voiceoverUrl}/><div className="actions"><a className="btn secondary" href={voiceoverUrl} download={voiceoverName}>Unduh voiceover WAV</a></div>
   </div>}
  </section>

  <div className="grid">
   <section className="panel">
    <h2>02 · Naskah narasi</h2><p className="hint">Tempel naskah yang telah disetujui guru. Teks asli tidak diringkas atau ditulis ulang.</p>
    <div className="field"><label>Isi naskah · Bahasa Indonesia</label><textarea value={text} onChange={e=>setText(e.target.value)} placeholder={"Selamat datang di CADAS!\n\nHari ini kita akan belajar nilai tempat..."} maxLength={30000}/></div>
    <div className="row"><div className="metric"><b>{count.toLocaleString("id-ID")}</b><span>Karakter</span></div><div className="metric"><b>{segments}</b><span>Estimasi segmen</span></div></div>
    <div className="divider"/>
    <div className="actions"><button className="btn" onClick={generate} disabled={busy||!text.trim()||!status?.enabled}>{busy?"Memproduksi…":"▶ Produksi audio"}</button><button className="btn ghost" onClick={()=>{setText("");setError("");setNotice("");}}>Bersihkan naskah</button></div>
    {audioUrl&&<div style={{marginTop:22}}><h2>Hasil produksi <span className="pill">WAV</span></h2><audio className="audio" controls src={audioUrl}/><div className="actions"><a className="btn secondary" href={audioUrl} download={audioName}>Unduh audio WAV</a></div></div>}
   </section>
   <aside className="stack">
    <section className="panel"><h2>03 · Pengaturan suara</h2><p className="hint">Default produksi yang dipilih untuk CADAS.</p>
     <div className="field"><label>Model AI TTS</label><select value={selectedModel} onChange={e=>setSelectedModel(e.target.value)}>{(status?.models||[]).map(item=><option value={item.id} key={item.id}>{item.label}</option>)}</select><p className="small">{status?.models?.find(item=>item.id===selectedModel)?.description||"Model TTS Gemini."}</p></div>
     <div className="field"><label>Suara / voice</label><select value={selectedVoice} onChange={e=>setSelectedVoice(e.target.value)}>{(status?.voices||[]).map(item=><option value={item.id} key={item.id}>{item.id} · {item.style}</option>)}</select><p className="small">Default Charon. Pilihan suara mengikuti katalog resmi Gemini TTS.</p></div>
     <div className="field"><label>Bahasa</label><input readOnly value={status?.language||"Bahasa Indonesia (deteksi otomatis)"}/></div>
     {status?.provider==="gemini"&&<div className="field"><label>Project Google AI Studio · pilih manual</label><select value={credentialSlot} onChange={e=>setCredentialSlot(Number(e.target.value))}>{status.keySlots.map(slot=><option value={slot} key={slot}>Project / GOOGLE_API_KEY_{slot}</option>)}</select><p className="small">Satu job menggunakan satu project. Jika terkena kuota/429, job berhenti tanpa berpindah project.</p></div>}
     <div className="divider"/><div className="metrics"><div className="metric"><b>{status?.keyCount||0}</b><span>Key terkonfigurasi</span></div><div className="metric"><b>{status?.provider==="gemini"?"API":"Mock"}</b><span>Provider</span></div><div className="metric"><b>Charon</b><span>Suara default</span></div></div>
    </section>
    <section className="panel"><h2>04 · Pemeriksaan mutu</h2><p className="hint">Audio harus diperiksa sebelum dipakai pada materi atau video pembelajaran.</p>
     <div className="checks">{["Pelafalan angka, istilah, dan tanda baca benar","Tidak ada kata yang hilang atau ditambahkan","Tempo, intonasi, serta jeda nyaman didengar","Awal dan akhir segmen tidak terpotong","Audio final sudah didengar ulang reviewer"].map(label=><label className="check" key={label}><input type="checkbox"/><span>{label}</span></label>)}</div>
     <p className="small">Studio tidak otomatis menyetujui audio. Keputusan akhir berada pada guru/operator CADAS.</p>
    </section>
   </aside>
  </div>
  <footer className="foot">CADAS Voice Studio · alat internal operator · kredensial hanya dipakai server-side · mode unduhan operator tidak disimpan permanen di server; CADAS menyimpan hasil melalui API backend.</footer>
 </main>;
}
