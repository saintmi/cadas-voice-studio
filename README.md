# CADAS Voice Studio

Internal adult-operated service for producing draft narration audio for CADAS lessons. It is not a student-facing application and does not expose public TTS endpoints.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Gemini TTS is the default provider. Configure `GOOGLE_API_KEY_1` (or `GEMINI_API_KEYS_JSON`) as a server-side environment secret and set a strong `STUDIO_ACCESS_PASSWORD`. The mock provider is available only when explicitly selected with `TTS_PROVIDER=mock`; its output is a test tone, never production narration. Real Gemini requests are server-side only.

## Service boundary

Voice Studio currently returns WAV bytes and response metadata to a trusted CADAS backend. It does not persist audio for later retrieval. CADAS-side durable storage, job/asset registry, and full authoring UI integration must not be described as complete without a verified end-to-end smoke test.

Never place provider keys, automation tokens, or Vercel bypass secrets in browser code, student HTML, Git, or logs.

## Central documentation

All architecture, API, integration, TTS provider policy, security, and deployment documentation is maintained in [cadas-video-production/docs/integration/voice-studio](https://github.com/saintmi/cadas-video-production/tree/main/docs/integration/voice-studio).

This repository contains service code only. Its `docs/README.md` is a pointer; do not maintain duplicate documentation here.

## Verification

Run `npm test`, `npm run typecheck`, and `npm run build`. Check the latest [GitHub Actions workflows](https://github.com/saintmi/cadas-voice-studio/actions) for the exact commit before reporting a PASS.
