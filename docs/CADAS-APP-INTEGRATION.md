# CADAS ↔ Voice Studio — app-to-app integration plan

## Target architecture

CADAS remains the system of record for curriculum, lesson content, student delivery, approvals and published assets. Voice Studio is a trusted production service that accepts approved narration inputs and returns generated media.

```text
CADAS authoring / teacher workflow
        |
        | server-to-server request (never browser/student)
        v
CADAS Voice Studio API
        |
        | WAV bytes + asset metadata + checksum
        v
CADAS backend validates response
        |
        +--> CADAS object storage (durable WAV)
        |
        +--> CADAS database (job + asset metadata)
        |
        v
Teacher review / approval
        |
        v
Video/HTML material assembly and publication
```

## Phase 1 — immediate binary handoff (implemented in API)

- CADAS backend calls `POST /api/tts` or `POST /api/voiceover`.
- Voice Studio returns the WAV bytes directly in the HTTP response.
- Both routes return a unique response asset UUID, filename, SHA-256 checksum, provider/model/voice metadata and timing headers.
- CADAS must save the response bytes in its own durable storage and persist the metadata.
- No machine token, Vercel bypass secret, Google API key or provider credential may reach browser code, student HTML or a public URL.

The asset UUID currently identifies one generation response only. It is not a persistent retrieval key; Voice Studio does not yet retain the WAV after the response completes.

## Phase 2 — durable job and asset registry (next implementation)

Add durable storage behind Voice Studio, preferably using the existing CADAS infrastructure rather than introducing another database:
- Store job metadata in the existing CADAS PostgreSQL/Neon database through a narrowly scoped backend integration.
- Store WAV files in CADAS-owned object storage (or a Vercel Blob store if the project explicitly provisions it).
- Add `POST /api/jobs` to create a job and return `202 + jobId`.
- Add `GET /api/jobs/:jobId` for status and metadata.
- Add `GET /api/assets/:assetId` for authenticated WAV retrieval.
- Add idempotency keys to prevent duplicate TTS charges when CADAS retries.
- Track lifecycle: `requested → generating → generated → reviewing → approved/rejected → archived`.
- Record source text hash/version, SRT hash, voice/model, duration, checksum, timestamps, failure category and reviewer decision.
- Retain original generated asset versions; regeneration creates a new version, never silently overwrites approved media.

Do not use Vercel function local filesystem as permanent storage. Provision and test the database/object-storage adapters before advertising a persistent GET endpoint.

## Phase 3 — CADAS workflow integration

- Add a teacher/operator action in CADAS authoring: “Generate narration”.
- CADAS sends only the approved script/SRT from its server.
- Show job status and retryable errors in the CADAS authoring UI.
- Store returned asset metadata and WAV under the lesson/video version.
- Require human audio review before the asset can be marked approved.
- Link the approved WAV to video assembly and HTML lesson packaging.
- Keep student playback on CADAS delivery infrastructure; students never call Voice Studio.

## Phase 4 — production hardening

- Separate service credentials from human operator passwords and rotate them periodically.
- Add request signing or scoped tokens per environment/service.
- Add rate limits, maximum payload size, request timeout, idempotency and audit logs.
- Add checksum verification, WAV header/duration validation and malware/content-type checks.
- Add alerting for quota/rate-limit failures; never rotate Google projects automatically to bypass quotas.
- Add integration tests from CADAS backend against a mock Voice Studio, then a controlled production smoke test.
- Add retention/deletion policy and backup/restore tests for durable assets.

## Current limits and acceptance criteria

| Capability | Current state |
|---|---|
| Machine-to-machine authentication | Available |
| Server-to-server TTS and SRT voiceover | Available |
| WAV returned in same HTTP response | Available |
| Unique asset ID and SHA-256 response checksum | Available after API update |
| Durable WAV storage in Voice Studio | Not implemented |
| Later GET by job/asset ID | Not implemented |
| CADAS-side durable persistence and UI integration | Not implemented |
| Human audio approval workflow | Operator review in Studio; not yet integrated into CADAS |

The integration is complete only when CADAS can generate, persist, retrieve, review, approve and play a versioned asset without exposing credentials to the browser or students.
