# Gemini TTS — CADAS Voice Studio default configuration

Verified against Google's Gemini Developer API documentation on 4 December 2026.

## Selected model and voice

| Setting | Value |
|---|---|
| Model | \`gemini-3.8-flash-lite-tts\` |
| Voice | \`Kore\` |
| Language | Bahasa Indonesia; automatic language detection |
| Output | WAV, 16-bit PCM, 24 kHz mono by default |
| API | Gemini Developer API, Interactions endpoint |

Google describes Flash-Lite TTS as optimized for high throughput, low latency and cost-efficient speech generation. The Kore preset is one of the prebuilt voices; its listed characteristic is "Firm". Indonesian is one of the supported languages.

## Request path

Server calls \`POST https://generativelanguage.googleapis.com/v1beta/interactions\` using the selected project key in the \`x-goog-api-key\` header. The request specifies \`response_format: { type: "audio" }\` and \`generation_config.speech_config: [{ voice: "Kore" }]\`. The audio is returned in \`output_audio.data\` as base64 and validated as RIFF/WAVE before it is accepted.

## Free Tier / quota

Google currently lists Standard input and output for this model as free of charge on Free Tier. Actual request limits are per project and are shown by AI Studio. Pricing does not guarantee a fixed daily token allowance shared by each project. Check RPM, TPM and RPD for each project. Free Tier content may be used to improve Google's products; never submit student personal or confidential data.

## Multi-project behavior

The application can store up to 150 key values in \`GEMINI_API_KEYS_JSON\` and lets the operator select one project for one production job. A 429/quota error stops that job. There is no automatic key rotation, quota pooling or failover. Separate projects must not be combined to circumvent documented limitations; ask Google for express approval before centralized multi-project production.

## Policy gate

Google's Gemini API Additional Terms effective 23 March 2026 restrict use as part of an API Client directed toward or likely to be accessed by people under 18. CADAS serves school-age learners. This studio is adult-operated and is not installed in the student app, but the CADAS owner has confirmed that Google approval has been obtained. Production calls additionally require `GEMINI_POLICY_APPROVED=true` in the deployment environment as an explicit record of that confirmation.

## Official references

- [Speech generation (Gemini Developer API)](https://ai.google.dev/gemini-api/docs/speech-generation)
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms)
- [Google APIs Terms of Service](https://developers.google.com/terms)
