export function createMockWav(durationSeconds = 0.8, sampleRate = 24000): Buffer {
  const channels = 1;
  const bitsPerSample = 16;
  const samples = Math.max(1, Math.floor(durationSeconds * sampleRate));
  const dataSize = samples * channels * bitsPerSample / 8;
  const out = Buffer.alloc(44 + dataSize);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + dataSize, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(channels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * channels * bitsPerSample / 8, 28);
  out.writeUInt16LE(channels * bitsPerSample / 8, 32);
  out.writeUInt16LE(bitsPerSample, 34);
  out.write("data", 36);
  out.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i++) {
    const sample = Math.round(Math.sin(2 * Math.PI * 440 * i / sampleRate) * 4000);
    out.writeInt16LE(sample, 44 + i * 2);
  }
  return out;
}

function getWavParts(wav: Buffer): { fmt: Buffer; data: Buffer } {
  if (wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Output audio bukan file WAV RIFF yang valid.");
  }
  let offset = 12;
  let fmt: Buffer | undefined;
  let data: Buffer | undefined;
  while (offset + 8 <= wav.length) {
    const id = wav.toString("ascii", offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    if (end > wav.length) throw new Error("Chunk WAV terpotong.");
    if (id === "fmt ") fmt = wav.subarray(start, end);
    if (id === "data") data = wav.subarray(start, end);
    offset = end + (size % 2);
  }
  if (!fmt || !data) throw new Error("Chunk fmt/data tidak ditemukan pada WAV.");
  return { fmt, data };
}

export function mergeWavFiles(files: Buffer[], pauseMs = 280): Buffer {
  if (files.length === 0) throw new Error("Tidak ada audio untuk digabung.");
  const parts = files.map(getWavParts);
  const fmt = parts[0].fmt;
  for (const part of parts.slice(1)) {
    if (!part.fmt.equals(fmt)) throw new Error("Format audio antarsegmen berbeda; penggabungan dibatalkan.");
  }
  const byteRate = fmt.length >= 12 ? fmt.readUInt32LE(8) : 0;
  const blockAlign = fmt.length >= 14 ? fmt.readUInt16LE(12) : 1;
  const pauseBytes = Math.max(0, Math.floor(byteRate * Math.max(0, pauseMs) / 1000 / blockAlign) * blockAlign);
  const silence = Buffer.alloc(pauseBytes);
  const dataParts: Buffer[] = [];
  parts.forEach((part, index) => {
    dataParts.push(part.data);
    if (index < parts.length - 1 && pauseBytes > 0) dataParts.push(silence);
  });
  const data = Buffer.concat(dataParts);
  const out = Buffer.alloc(12 + 8 + fmt.length + 8 + data.length);
  out.write("RIFF", 0);
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(fmt.length, 16);
  fmt.copy(out, 20);
  const dataHeader = 20 + fmt.length;
  out.write("data", dataHeader);
  out.writeUInt32LE(data.length, dataHeader + 4);
  data.copy(out, dataHeader + 8);
  return out;
}
