# CADAS Voice Studio

Studio internal untuk produksi narasi pembelajaran menggunakan Gemini Text-to-Speech.

## Status

Repository baru — fondasi awal. Belum terhubung ke API key, database, atau deployment.

## Prinsip produk

- Aplikasi produksi internal untuk operator dewasa; bukan aplikasi siswa dan tidak menyediakan akses Gemini API langsung kepada siswa.
- API key hanya digunakan di server. Jangan pernah meletakkan key di browser, source code, issue, log, atau commit.
- Mendukung pool project Google AI Studio yang benar-benar terpisah, dengan status dan pemakaian dicatat per project.
- Per project berlaku rate limit tersendiri. Key berbeda di project yang sama tidak menambah kuota.
- Model TTS harus diuji per project. Harga Free Tier tidak menjamin setiap project memiliki kuota atau akses model yang sama.
- File audio harus bisa dipreview, diunduh, dan ditinjau manusia sebelum dipakai.
- Jangan mengirim data pribadi/sensitif ke Free Tier; Google menyatakan konten dari layanan gratis dapat dipakai untuk peningkatan produk.

## Rencana fase

1. Foundation: UI studio, server-side TTS adapter, audio WAV, validasi input.
2. Key management: penyimpanan key terenkripsi dan metadata project; status per-model; kontrol batas pemakaian.
3. Batch production: antrean pekerjaan, segmentasi naskah, retry yang taat rate limit, hasil per segmen.
4. Quality control: preview, perbandingan voice/model, checklist review, ekspor WAV/MP3 dan metadata.
5. Deployment: Vercel + database persisten + authentication admin.

## Catatan kepatuhan

Google Gemini API Additional Terms efektif 23 Maret 2026 menyatakan layanan tidak boleh digunakan sebagai bagian dari situs/aplikasi yang ditujukan kepada atau kemungkinan diakses oleh individu di bawah 18 tahun. Karena CADAS menyediakan materi bagi pelajar, penggunaan Gemini TTS untuk alur aset CADAS perlu diklarifikasi secara tertulis kepada Google sebelum integrasi produksi ke pengalaman siswa. Studio ini karena itu dirancang sebagai alat authoring internal untuk orang dewasa dan tidak boleh dipasang sebagai fitur TTS runtime di aplikasi siswa.

Free Tier juga menyatakan konten yang dikirim dan dihasilkan dapat digunakan untuk peningkatan produk Google; jangan kirim informasi sensitif, rahasia, atau data pribadi siswa.

## Dokumen

- [Arsitektur](docs/ARCHITECTURE.md)
- [Model dan API TTS](docs/GEMINI-TTS.md)
- [Keamanan key](docs/KEY-SECURITY.md)
- [Checklist deployment](docs/DEPLOYMENT.md)

## Development

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Belum ada secret yang disertakan. Konfigurasi key dan database harus dilakukan di environment lokal/Vercel, tidak di Git.
