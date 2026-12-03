# Deployment checklist

Deployment is intentionally not ready until the security and policy gates below are met.

## Before first deployment

- [ ] Choose and configure persistent database.
- [ ] Choose and configure durable object storage for audio.
- [ ] Configure adult-operator authentication and an allowlist.
- [ ] Configure `AUTH_SECRET` and `KEY_ENCRYPTION_KEY` in Vercel only.
- [ ] Verify all TTS calls execute server-side.
- [ ] Verify no key can be read from browser network responses or browser bundles.
- [ ] Configure request size, duration, concurrency and abuse controls.
- [ ] Configure job timeout, retries and idempotency.
- [ ] Add retention and deletion controls for scripts/audio.
- [ ] Add backup and restore procedure for metadata.

## Gemini-specific release gates

- [ ] Obtain written Google confirmation that an adult-operated authoring studio may generate audio assets intended for CADAS student materials under the current age restriction.
- [ ] Obtain written Google approval for any proposed use of multiple free-tier projects to serve one centralized production workload. Do not assume 150 projects mean 150x permitted throughput.
- [ ] Verify the exact model IDs, Free/Paid eligibility and project-specific quota in each authorized project.
- [ ] Test Indonesian audio quality with non-sensitive sample text.
- [ ] Record data-handling and human-review implications for Free Tier; do not upload student personal data.
- [ ] Add explicit model lifecycle checks for preview models.

## Release validation

- [ ] Authentication and authorization tests pass.
- [ ] Server-only credential tests pass.
- [ ] Quota/backoff tests pass.
- [ ] Audio format/duration/checksum validation passes.
- [ ] Partial batch failure is recoverable.
- [ ] Human approval is required before export.
- [ ] Vercel deployment and smoke tests pass.

A successful Vercel build does not mean the Gemini integration is approved or production-ready.
