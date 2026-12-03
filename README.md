# CADAS Voice Studio

Studio internal untuk produksi narasi pembelajaran menggunakan provider Text-to-Speech, dengan Gemini sebagai kandidat utama setelah pemeriksaan kebijakan dan akses.

## Status — 4 Desember 2026

Repository sudah memiliki dokumen arsitektur, model TTS, keamanan kredensial, dan checklist deployment. Belum ada aplikasi UI/API, database, penyimpanan audio, integrasi Gemini, ataupun deployment Vercel.

**Gemini production integration is gated.** Google Gemini API Additional Terms effective 23 March 2026 restrict use as part of API Clients directed toward or likely to be accessed by individuals under 18. Karena CADAS digunakan siswa, penggunaan Gemini untuk membuat aset audio yang kemudian dipakai di materi siswa harus diklarifikasi tertulis kepada Google. Sampai jelas, Gemini production calls tetap nonaktif.

## Prinsip produk

- Aplikasi produksi internal untuk operator dewasa; bukan aplikasi siswa dan tidak menyediakan akses Gemini API langsung kepada siswa.
- API key hanya digunakan di server. Jangan pernah meletakkan key di browser, source code, issue, log, atau commit.
- Studio dapat menginventarisasi beberapa project Google AI Studio yang memang dimiliki/diotorisasi, dan mencatat status serta penggunaan per project.
- Kuota berlaku pada tingkat project, bukan per API key. Jangan melakukan rotasi otomatis antarp-project untuk menghindari batas kuota; penggunaan satu pool terpusat untuk meningkatkan throughput perlu persetujuan Google.
- Model TTS harus diuji per project. Harga Free Tier tidak menjamin setiap project memiliki kuota atau akses model yang sama.
- File audio harus bisa dipreview, diunduh, dan ditinjau manusia sebelum dipakai.
- Free Tier dapat menggunakan konten untuk peningkatan produk Google; jangan kirim data pribadi, rahasia, atau sensitif siswa.

## Rencana fase

1. Foundation: UI studio, server-side provider adapter, audio WAV, validasi input.
2. Key management: penyimpanan key terenkripsi dan metadata project; status per-model; kontrol batas pemakaian.
3. Batch production: antrean pekerjaan, segmentasi naskah, retry yang taat rate limit, hasil per segmen.
4. Quality control: preview, perbandingan voice/model, checklist review, ekspor WAV/MP3 dan metadata.
5. Deployment: Vercel + database persisten + authentication admin.

## Catatan kepatuhan

- Gemini API Additional Terms effective 23 March 2026: pengguna API harus berusia 18+ dan layanan tidak boleh digunakan sebagai bagian dari website/aplikasi/layanan yang ditujukan kepada atau kemungkinan diakses individu di bawah 18 tahun.
- Studio ini dirancang sebagai alat authoring internal untuk orang dewasa dan bukan runtime TTS di aplikasi siswa. Namun, apakah penggunaan Gemini untuk menghasilkan aset audio yang nantinya dipublikasikan dalam materi CADAS siswa diperbolehkan belum dapat dipastikan dari teks ketentuan. Minta konfirmasi tertulis dari Google sebelum mengaktifkan Gemini untuk produksi CADAS.
- Google APIs Terms §2(d) melarang upaya mengakali batas API. Karena itu, 150 project tidak otomatis dapat diperlakukan sebagai 150x kuota untuk satu workload. Jangan mengaktifkan automatic cross-project quota rotation tanpa persetujuan tertulis Google.
- Free Tier menyatakan konten yang dikirim dan dihasilkan dapat digunakan untuk peningkatan produk Google; jangan kirim informasi sensitif, rahasia, atau data pribadi siswa.

## Dokumen

- [Arsitektur](docs/ARCHITECTURE.md)
- [Model dan API TTS](docs/GEMINI-TTS.md)
- [Keamanan key](docs/KEY-SECURITY.md)
- [Checklist deployment](docs/DEPLOYMENT.md)

## Development

Prasyarat: Node.js 20+ dan npm.

Belum tersedia aplikasi yang dapat dijalankan. Fondasi UI dan API akan dibuat setelah keputusan stack, autentikasi, database, object storage, serta policy gate dikunci. Jangan menambahkan secret ke repository.
