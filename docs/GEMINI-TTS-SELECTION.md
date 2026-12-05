# Gemini TTS model and voice selection

## Studio defaults

- Model: `gemini-3.8-flash-lite-tts` (Flash-Lite).
- Voice: `Kore`.
- Both settings are independent and may be changed before each narration or SRT voiceover job.
- The last model and voice selection are remembered in the operator's browser only.
- The server accepts only the model IDs and prebuilt voice IDs in the allowlists in `lib/config.ts`.

## Available models

| Model | Studio role |
|---|---|
| `gemini-3.8-flash-lite-tts` | Default workhorse for efficient, high-volume narration and routine read-aloud production. |
| `gemini-3.8-flash-tts` | Optional higher-fidelity model for expressive studio narration, complex dialogue, and difficult pronunciation. |

Both models use the same Gemini TTS request schema. Do not expose arbitrary model IDs from the browser.

## Available prebuilt voices

Kore is the default. The selector exposes the 30 prebuilt studio voices documented by Google:

`Kore`, `Zephyr`, `Puck`, `Charon`, `Fenrir`, `Leda`, `Orus`, `Aoede`, `Callirrhoe`, `Autonoe`, `Enceladus`, `Iapetus`, `Umbriel`, `Algieba`, `Despina`, `Erinome`, `Algenib`, `Rasalgethi`, `Laomedeia`, `Achernar`, `Alnilam`, `Schedar`, `Gacrux`, `Pulcherrima`, `Achird`, `Zubenelgenubi`, `Vindemiatrix`, `Sadachbia`, `Sadaltager`, and `Sulafat`.

The voice selector shows the official short style descriptor next to each voice. Additional voices in Google's Extended Voice Library are not exposed until their list, licensing/consent requirements, and production behavior are separately tested.

## Request contract

Gemini 3.8 TTS uses the v1beta Interactions API. The transcript is passed verbatim in a `user_input` content item. Sustained delivery instructions belong in a `speech_metadata` annotation, not prefixed to the transcript. The selected voice is sent in `generation_config.speech_config`.

Unary Gemini 3.8 TTS responses are WAV with a RIFF header at 24 kHz, mono, 16-bit PCM. The adapter preserves valid WAV bytes and only wraps raw PCM when the provider explicitly reports an appropriate PCM MIME type.

## Security and production gate

- API keys remain server-side and are never returned by the status endpoint.
- The API route validates model and voice against server-side allowlists.
- A job uses only the explicitly selected credential slot; there is no automatic project rotation after a quota or 429 response.
- Gemini remains disabled unless both `GEMINI_TTS_ENABLED=true` and `GEMINI_INTERNAL_STUDIO_ONLY=true` are configured and a key exists.
- The internal-studio flag describes the operator-only access boundary; it is not a legal approval from Google. The existing written-policy clarification gate remains in force.

## Validation

The automated suite covers default model/voice values, allowlist rejection, request schema, selected model/voice propagation, WAV response extraction, and provider error handling. Production inference still requires an authorized live API key and a separate smoke test; unit tests do not claim that a live Google request succeeded.
