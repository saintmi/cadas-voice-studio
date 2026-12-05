# Kokoro TTS integration

## Role in CADAS Voice Studio

Kokoro-82M is the recommended speech engine for English classroom dialogue production. The Next.js application remains on Vercel; inference runs on a separate host that exposes an OpenAI-compatible Kokoro-FastAPI endpoint. Vercel must not download or load the model into a serverless function.

The studio currently supports:
- US English voice presets: `af_heart`, `af_bella`, `af_nicole`, `af_sarah`, `af_sky`, `am_adam`, `am_michael`.
- UK English voice presets: `bf_emma`, `bf_isabella`, `bm_george`, `bm_lewis`.
- Separate Teacher/Narrator and Student/Learner voice assignment for dialogue scripts.
- Timestamp-preserving SRT voiceover using one selected default voice per job.

## Server configuration

Set these variables in the Vercel server environment (or local `.env.local`):

| Variable | Purpose |
|---|---|
| `TTS_PROVIDER` | Set to `kokoro` to make Kokoro the default engine. |
| `KOKORO_TTS_BASE_URL` | Base URL of the inference service, without the `/v1/audio/speech` suffix. |
| `KOKORO_TTS_API_KEY` | Optional bearer token if the inference service requires authentication. |
| `KOKORO_TTS_MODEL` | Model identifier accepted by the service; defaults to `kokoro`. |
| `KOKORO_TTS_VOICE` | Default voice; defaults to `af_heart`. |

Never put the inference token in a `NEXT_PUBLIC_*` variable or browser code. The server sends:
`POST {KOKORO_TTS_BASE_URL}/v1/audio/speech`

Example JSON request:

```json
{
  "model": "kokoro",
  "input": "Good morning, everyone!",
  "voice": "af_heart",
  "response_format": "wav",
  "speed": 1
}
```

The service must return a RIFF/WAVE audio response. The adapter enforces a 120-second request timeout and rejects invalid or non-WAV output. Speed is clamped to the supported application range of 0.7–1.2.

## Dialogue authoring format

Enter one utterance per line:

```text
Teacher: Good morning, everyone!
Student: Good morning, Miss!
Teacher: Today, we are learning how to ask for directions.
Student: Excuse me, how can I get to the library?
```

Teacher and Narrator use the selected Teacher voice. Student and Learner use the selected Student voice. Unlabelled lines use the default voice. Other speaker labels are preserved as text but currently use the default voice. The output is merged in the original line order with a short pause between turns.

## Hosting and cost boundary

Kokoro model weights may be available under an open-source license, but inference is not cost-free: a CPU/GPU host, bandwidth, uptime, and maintenance may incur charges. A free/sleeping host may introduce cold starts and is not appropriate for dependable batch production without measured performance. The application does not create a hosting account, provision compute, or silently deploy a model.

Before enabling production, select an inference host, confirm its privacy and retention behavior, configure its access token, and run the smoke tests below. Do not send student names, IDs, grades, or other personal data to the service.

## Acceptance checklist

1. `KOKORO_TTS_BASE_URL` is configured only as a server-side secret/configuration value.
2. The authenticated status endpoint reports Kokoro available.
3. Generate a short US voice WAV and confirm it is playable.
4. Generate a short UK voice WAV and confirm the accent differs as expected.
5. Generate a Teacher/Student exchange and confirm each role uses its assigned voice in sequence.
6. Confirm invalid service responses, timeouts, and HTTP errors fail the job visibly.
7. Generate an SRT voiceover and confirm the WAV duration/timeline preserves cue positions.
8. Confirm the audio is reviewed by an adult operator before it is used in learning materials.

## Gemini separation

Gemini remains a separate optional provider. Its Kore preset and policy restrictions are unchanged. Do not enable Gemini production for CADAS until the applicable Google policy question has been resolved in writing.
