# CADAS Voice Studio — automation API

Trusted CADAS server-side automation can call the production routes without an operator password.

## Authentication

Send either:
- `x-cadas-automation-token: <CADAS_AUTOMATION_TOKEN>`, or
- `Authorization: Bearer <CADAS_AUTOMATION_TOKEN>`.

The token is stored only as a sensitive Vercel Production environment variable. Do not put it in browser JavaScript, student HTML, GitHub, logs, or client-side environment variables. Human operators may continue using `x-studio-password`.

Vercel Deployment Protection is not disabled. The project has a separate Vercel automation-bypass secret; trusted server-side callers must also send `x-vercel-protection-bypass` with that secret to reach a protected deployment URL. Never expose either secret to students or the browser.

## Routes

### GET /api/status
Returns provider readiness, available models/voices and configured key-slot metadata. It never returns secrets.

### POST /api/voiceover
JSON body:
```json
{
  "srtText": "1\n00:00:00,000 --> 00:00:10,000\nNarasi...",
  "model": "gemini-3.8-flash-lite-tts",
  "voice": "Charon",
  "credentialSlot": 1
}
```
Returns a timeline-aligned WAV. Subtitle gaps remain silent. Maximum 60 cues and 12 speech groups.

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
Returns a WAV file.

Both generation routes validate model and voice server-side, enforce text limits, stop on quota errors, and never rotate projects automatically. Gemini generation additionally requires `TTS_PROVIDER=gemini`, `GEMINI_TTS_ENABLED=true`, `GEMINI_INTERNAL_STUDIO_ONLY=true`, `GEMINI_POLICY_APPROVED=true`, and at least one configured Google API key.

## CADAS Video 1 pilot

Use the existing SRT for Video 1 Bentuk Aljabar, voice `Charon`, and inspect the returned WAV before assembling the MP4. An HTTP 200 response alone is not audio QA approval.
