# Architecture — CADAS Voice Studio

## Product boundary

CADAS Voice Studio is an internal authoring tool operated by adult staff. It is not a student application, does not expose Gemini credentials to students, and does not provide public TTS endpoints.

The studio produces reviewable audio assets. A generated asset is not considered approved until a human operator listens to it and accepts it.

**Compliance gate:** the current Gemini API Additional Terms (effective 23 March 2026) prohibit use of Gemini API / Google AI Studio as part of an API Client directed toward or likely to be accessed by people under 18. The CADAS owner has confirmed that Google approval for this authoring use has been obtained. Production remains fail-closed unless `GEMINI_POLICY_APPROVED=true` is explicitly recorded in the deployment environment; this flag records the owner confirmation and is not itself evidence supplied by Google.

## Main workflow

1. Operator signs in.
2. Operator creates a production project and pastes/imports a narration script.
3. Text is validated and split into manageable passages without changing wording.
4. Operator selects a provider/model/voice and generates a draft.
5. Audio is previewed; operator can regenerate an individual passage.
6. Operator reviews pronunciation, omissions, pacing, pauses and consistency.
7. Approved segments are combined and exported with a manifest.

## Provider boundary

Use a provider adapter so the studio is not coupled to a single model:

`SpeechProvider.synthesize({ text, model, voice, style, format })`

The Gemini adapter must be server-only and disabled by a configuration flag until the compliance gate is cleared. A mock provider may be used for UI and workflow development.

## Job lifecycle

`draft → queued → generating → generated → reviewing → approved → exported`

Failures must be visible and recoverable. A failed segment must not silently cause the rest of a script to be exported as if complete.

## Data model (logical)

- `production_projects`: project title, subject, grade band, status.
- `scripts`: exact source text, language, version and content hash.
- `audio_jobs`: provider, model, voice settings, status, request timestamps and error category.
- `audio_segments`: source range, output object location, duration, checksum and review status.
- `provider_projects`: non-secret project label, provider, project identifier, enabled models and observed quota metadata.
- `provider_usage`: request/usage observations per project and model.
- `audit_events`: operator, action, time and affected record.

Raw API credentials must not appear in these tables in plaintext. See [Key security](KEY-SECURITY.md).

## Deployment shape

- Web UI: Vercel.
- Server endpoints: operator-password routes plus token-authenticated server-to-server automation routes. Automation credentials remain server-side and are never exposed to student clients.
- Persistent job metadata: database adapter; database provider is a deployment decision, not hard-coded.
- Audio: object-storage adapter; do not rely on Vercel's ephemeral filesystem for durable files.
- Authentication: allowlisted adult operators.
- Secrets: encrypted at rest and decrypted only inside server-side execution.

## Non-goals

- No student-facing runtime TTS.
- No student access to provider keys or provider selection.
- No automatic cross-project key rotation to get around per-project rate limits.
- No synthetic voice cloning/replication unless rights, consent and provider terms are explicitly verified.
- No automatic approval of generated audio.
