# CADAS Voice Studio

Studio internal untuk produksi narasi pembelajaran CADAS.

## Default engine

- Model: \`gemini-3.8-flash-lite-tts\`
- Prebuilt voice: \`Kore\`
- Bahasa: Bahasa Indonesia; dideteksi otomatis dari naskah.
- Output: WAV 16-bit PCM, default 24 kHz mono.
- API: Gemini Developer API Interactions endpoint.

## Fitur saat ini

- Aplikasi Next.js dengan tampilan studio produksi.
- Password operator; request TTS berjalan server-side.
- Mode \`mock\` untuk menguji UI, API, segmentasi, WAV, preview dan download tanpa memanggil Google.
- Mode Gemini terkunci oleh dua flag kebijakan.
- Satu environment variable \`GEMINI_API_KEYS_JSON\` menampung hingga 150 key project.
- Operator memilih satu project secara eksplisit untuk setiap job.
- Naskah panjang dipisah menjadi segmen, disintesis berurutan, lalu digabung dengan jeda 280 ms.
- Jika terjadi 429/kuota, job berhenti. Tidak ada auto-rotation/failover lintas project.
- Hasil dapat dipreview dan diunduh. Saat ini audio tidak disimpan permanen di server.

## Local setup

\`\`\`bash
npm install
cp .env.example .env.local
npm run dev
\`\`\`

Atur \`STUDIO_ACCESS_PASSWORD\` ke secret acak minimal 16 karakter. Default provider adalah \`mock\`; mode ini menghasilkan nada uji, bukan suara AI.

Untuk pengujian Gemini setelah semua syarat kebijakan diklarifikasi, ubah environment lokal/server:

\`\`\`env
TTS_PROVIDER=gemini
GEMINI_TTS_MODEL=gemini-3.8-flash-lite-tts
GEMINI_TTS_VOICE=Kore
GEMINI_TTS_ENABLED=true
GEMINI_POLICY_APPROVED=true
GEMINI_API_KEYS_JSON='["KEY_FROM_PROJECT_001","KEY_FROM_PROJECT_002"]'
\`\`\`

Array JSON boleh berisi hingga 150 string key. Simpan key nyata hanya di \`.env.local\` atau Vercel Environment Variables. Jangan pernah commit key ke GitHub atau mengirimkannya melalui chat.

## Policy gate

Google Gemini API Additional Terms efektif 23 Maret 2026 membatasi penggunaan API sebagai bagian dari API Client yang ditujukan kepada atau kemungkinan diakses individu di bawah 18 tahun. CADAS digunakan oleh siswa usia sekolah. Studio ini adalah alat authoring internal untuk operator dewasa, bukan runtime TTS siswa; namun penggunaan untuk menghasilkan aset yang kemudian dipakai di materi siswa harus mendapat klarifikasi tertulis Google terlebih dahulu. Maka integrasi Gemini dinonaktifkan secara default.

Google juga melarang upaya mengakali batas API. Memiliki banyak project tidak dengan sendirinya memberi izin untuk menggabungkan kuota Free Tier menjadi satu pool produksi. Jangan mengaktifkan automatic project rotation atau perpindahan ketika 429. Minta persetujuan eksplisit Google untuk pola pemakaian lintas project.

Free Tier dapat menggunakan konten permintaan dan keluaran untuk peningkatan produk Google. Jangan kirim data pribadi siswa, data akademik individual, atau informasi rahasia.

## Commands

\`\`\`bash
npm test
npm run typecheck
npm run build
\`\`\`

## Implementation status

- [x] UI, adult operator access gate, server endpoints
- [x] Gemini model/voice defaults and Interactions API adapter
- [x] Mock audio workflow and WAV utilities
- [x] Transcript segmentation and chunk merge
- [x] Server-side key list up to 150; explicit project selection; no auto-rotation
- [ ] Local install/test/build (network package registry unavailable during initial work)
- [ ] Live Gemini backtest with authorized credentials
- [ ] Google written policy clarification
- [ ] Persistent database, object storage, and production audit history
- [ ] Vercel deployment

A successful Vercel build does not mean that Google has approved Gemini use for CADAS student-facing assets.
