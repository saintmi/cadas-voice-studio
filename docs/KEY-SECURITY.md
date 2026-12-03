# Key security and quota controls

## Credential handling

- Never commit API keys to Git.
- Never place keys in browser bundles, localStorage, URL parameters, client-visible logs or downloadable manifests.
- Never return a key to the browser after import.
- Encrypt credentials before persistent storage using an application encryption key held only in deployment secrets.
- Decrypt only in server-side request execution; minimize plaintext lifetime.
- Show a masked label and a non-reversible fingerprint, not the credential.
- Support revocation, disablement and replacement without exposing the previous value.
- Restrict key use to the Gemini API where supported by Google.

## Key/project registry

Store metadata separately from the secret:
- operator-supplied project label;
- Google Cloud project identifier (when known);
- credential fingerprint;
- enabled/disabled state;
- last validation time;
- available model IDs;
- observed RPM/TPM/RPD and last observation time;
- usage and error history.

Do not assume different API keys mean different quota pools. Quotas are per project.

## Quota-respecting behavior

- On 429, stop or back off according to the provider's retry guidance.
- Surface the project/model and error category to the operator.
- Do not automatically switch to another project to bypass a depleted project's documented limit.
- Do not spread a single workload across multiple free projects to evade an API limitation. Obtain Google's express approval first.
- Production usage that needs dependable throughput should use an approved paid tier or another expressly authorized arrangement.

## Data minimization

- Do not send student names, IDs, grades, performance records or other personal data to TTS.
- TTS inputs should contain narration text only, preferably without student-specific information.
- Logs should store request IDs, model, lengths, durations and error categories, not full sensitive scripts or audio payloads.
- Access to generated audio and scripts must be limited to authenticated adult operators.

## Required server secrets (names only)

- `AUTH_SECRET`
- `KEY_ENCRYPTION_KEY`
- provider credentials (added only after policy approval)
- database and object-storage credentials

Actual secret values must be configured in Vercel Environment Variables or a local ignored `.env.local`; never commit them.
