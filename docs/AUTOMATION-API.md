# CADAS Voice Studio — automation API

Trusted CADAS server-side automation can call the production routes without an operator password.

## Authentication

Send either:
- `x-cadas-automation-token: <CADAS_AUTOMATION_TOKEN>`, or
- `Authorization: Bearer <CADAS_AUTOMATION_TOKEN>`.

The token is stored only as a sensitive Vercel Production environment variable. Do not put it in browser JavaScript, student HTML, GitHub, logs, or client-side environment variables. Human operators may continue using `x-studio-password`.

Vercel Deployment Protection is not disabled. Trusted server-side callers must also send `x-vercel-protection-bypass` with the configured Vercel automation-bypass secret. Keep both credentials in CADAS server-side environment variables only.

## Routes and binary response contract

### GET /api/status

Returns provider readiness, available models/voices and configured key-slot metadata. It never returns secrets.

### POST /api/voiceover

JSON body:
```json
{
  "srtText": "1\\n00:00:00,000 --> 00:00:10,000\\nNarasi...",
  "model": "gemini-3.8-flash-lite-tts",
  "voice": "Charon",
  "credentialSlot": 1
}
```

Returns the generated timeline-aligned WAV as the HTTP response body. Subtitle gaps remain silent. Maximum 60 cues and 12 speech groups.

### POST /api/tts

JSON body:
```json
{
  "text": "Naskah narasi...",
  "model": "gemini-3.8-flash-lite-tts",
  "voice": "Charon",
  "credentialSlot": 1
}
```

Returns the generated WAV as the HTTP response body.

### Response headers for both audio routes

- `Content-Type: audio/wav`
- `Content-Disposition: attachment; filename="...wav"`
- `X-CADAS-Asset-Id`: unique UUID for this generation response (not a persistent lookup ID).
- `X-CADAS-Asset-Filename`: suggested filename.
- `X-CADAS-Asset-Sha256`: SHA-256 checksum of the exact WAV response bytes.
- `X-CADAS-Asset-Status: generated`
- `X-TTS-Provider`, `X-TTS-Model`, `X-TTS-Voice` and route-specific timing/segment headers.

**Important:** the WAV is returned immediately and is not stored permanently by Voice Studio. CADAS must stream the response to its own durable object storage and persist the asset ID, filename, checksum, duration and generation metadata. The UUID identifies the response and cannot currently be used with a later GET endpoint to retrieve the same bytes.

## Server-to-server example (Node.js)

Run this only in a trusted CADAS backend/serverless function. Never call these routes from student HTML or browser JavaScript.

```ts
const response = await fetch(process.env.CADAS_VOICE_STUDIO_URL + "/api/voiceover", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-cadas-automation-token": process.env.CADAS_VOICE_STUDIO_TOKEN!,
    "x-vercel-protection-bypass": process.env.CADAS_VOICE_STUDIO_BYPASS!,
  },
  body: JSON.stringify({
    srtText,
    model: "gemini-3.8-flash-lite-tts",
    voice: "Charon",
    credentialSlot: 1,
  }),
});

if (!response.ok) {
  const error = await response.json().catch(() => ({ error: "Voice Studio request failed" }));
  throw new Error(error.error ?? "Voice Studio request failed");
}

const wav = Buffer.from(await response.arrayBuffer());
const checksum = response.headers.get("x-cadas-asset-sha256");
const assetId = response.headers.get("x-cadas-asset-id");
if (!wav.length || !checksum || !assetId) throw new Error("Incomplete audio asset response");

// Next: upload wav to CADAS-owned object storage, verify SHA-256,
// then persist its storage key and metadata in the CADAS database.
```

Both generation routes validate model and voice server-side, enforce text limits, stop on quota errors, and never rotate projects automatically. Gemini generation additionally requires `TTS_PROVIDER=gemini`, `GEMINI_TTS_ENABLED=true`, `GEMINI_INTERNAL_STUDIO_ONLY=true`, `GEMINI_POLICY_APPROVED=true`, and at least one configured Google API key.

## CADAS Video 1 pilot

Use the existing SRT for Video 1 Bentuk Aljabar, voice `Charon`, and inspect the returned WAV before assembling the MP4. An HTTP 200 response alone is not audio QA approval.
