# CADAS Voice Studio

Studio internal untuk produksi narasi pembelajaran CADAS.

## Default engine

- Default model: \`gemini-3.8-flash-lite-tts\` (Flash-Lite)
- Alternative model: \`gemini-3.8-flash-tts\` (higher expressive fidelity)
- Default prebuilt voice: \`Kore\` (30 official prebuilt voice options are selectable in the studio)
- Bahasa: Bahasa Indonesia; dideteksi otomatis dari naskah.
- Output: WAV 16-bit PCM, default 24 kHz mono.
- API: Gemini Developer API v1beta Interactions endpoint dengan structured speech metadata.

## Fitur

- Aplikasi Next.js dengan password operator.
- Mode \`mock\` untuk menguji UI dan pipeline tanpa memanggil Google.
- Model dan voice dapat dipilih terpisah pada setiap job; pilihan terakhir disimpan pada browser operator.
- Daftar model dibatasi pada dua model Gemini 3.8 TTS yang diverifikasi. Voice dropdown menggunakan 30 prebuilt voices resmi Gemini.
- Mendukung format env bernomor \`GOOGLE_API_KEY_1\` sampai \`GOOGLE_API_KEY_152\`.
- Setiap job memilih satu nomor key secara eksplisit; tidak ada auto-rotation ketika 429.
- Naskah panjang dipisah menjadi segmen, disintesis berurutan, lalu digabung dengan jeda 280 ms.
- Hasil dapat dipreview dan diunduh. Audio saat ini tidak disimpan permanen oleh server.

## Local setup

\`\`\`bash
npm install
cp .env.example .env.local
npm run dev
\`\`\`

Atur \`STUDIO_ACCESS_PASSWORD\` ke secret acak minimal 16 karakter. Default provider adalah \`mock\`; mode ini menghasilkan nada uji, bukan suara AI.

## API key format

Format yang disarankan mengikuti file .env yang sudah Anda miliki:

\`\`\`env
GOOGLE_API_KEY_1=AIza...
GOOGLE_API_KEY_2=AIza...
GOOGLE_API_KEY_3=AIza...
# continue through GOOGLE_API_KEY_152
\`\`\`

Aplikasi membaca key bernomor 1–152, mengabaikan baris placeholder/ kosong, menjaga nomor slot asli saat sebagian nomor kosong, dan tidak mengirim nilai key ke browser. Nomor yang sama tidak boleh berisi key duplikat. Jika tidak ada variabel bernomor, format lama \`GEMINI_API_KEYS_JSON\` tetap didukung sebagai fallback.

Untuk Vercel, buka **Project → Settings → Environment Variables** dan gunakan fitur paste/import beberapa environment variables dari clipboard. Vercel saat ini mendokumentasikan batas hingga 1.000 environment variables per environment per project dan ukuran gabungan maksimum 64 KB untuk deployment Node.js. 152 key lazimnya masih di bawah kedua batas itu, tetapi cek ukuran total env lainnya juga. Setelah disimpan, buat deployment baru agar nilainya aktif.

Simpan key nyata hanya di \`.env.local\` atau Vercel Secret variables. Jangan commit key ke GitHub, issue, log, frontend, atau mengirimkannya melalui chat.

## Commands

\`\`\`bash
npm test
npm run typecheck
npm run build
\`\`\`
