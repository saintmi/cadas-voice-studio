# Gemini TTS — model and policy notes

Checked against Google's published Gemini API documentation on 4 December 2026.

## Candidate models

The Google pricing documentation currently lists these useful free-tier TTS candidates:

| Model ID | Free tier | Intended evaluation |
|---|---|---|
| `gemini-3.8-flash-tts` | Standard input/output marked free | Primary quality candidate; studio-grade fidelity and long-form stability |
| `gemini-3.8-flash-lite-tts` | Standard input/output marked free | Efficiency / throughput candidate |
| `gemini-2.5-flash-preview-tts` | Standard input/output marked free | Compatibility candidate; preview-model limits and lifecycle must be monitored |
| `gemini-2.5-pro-preview-tts` | No free tier listed | Paid-only comparison candidate |

The exact available model IDs and prices must be refreshed from the official pricing page before each production release. Preview models can change and may have more restrictive rate limits.

## Free tier is not a daily token allowance guarantee

Google publishes per-model rates and project-specific limits. Do not assume a fixed free daily token amount shared by every project. For each project, check AI Studio's Rate Limits and Usage views and record RPM, TPM and RPD where available. Quotas can change.

## Data handling

Google's current Gemini API Additional Terms say unpaid Services can use prompts and responses to improve Google products and that human reviewers may process submitted content. Never submit personal, confidential or sensitive student information through the unpaid service. Production scripts must be sanitized.

## Commercial / child-audience policy gate

The Gemini API Additional Terms effective 23 March 2026 say:
- API users must be at least 18.
- The Services will not be used as part of an API Client directed toward or likely to be accessed by people under 18.
- AI Studio / Gemini API are intended for developers building for professional or business purposes, not consumer use.

CADAS serves school-age learners. The planned studio is adult-operated and offline from the student runtime, but its output may be placed in student-facing learning content. This distinction is not explicitly resolved by the text of the terms. Obtain written confirmation from Google before enabling Gemini production generation for CADAS assets. Until then the provider adapter remains disabled for production.

## Multi-project / multiple-key policy gate

Google API Terms §2(d) say developers must not attempt to circumvent documented API limitations; exceeding a limit requires Google's express consent. Google staff have also stated that Gemini API rate limits are per project, not per key.

The existence of 150 separate AI Studio projects does not by itself establish permission to aggregate their free quotas for one workload. Do not automatically rotate among projects when one reaches a limit. Obtain written approval from Google for the intended centralized use before using a multi-project pool to increase one production workload.

A future project registry may inventory separately authorized projects, record their observed quota and health, and route jobs only within the use Google has approved. It must not be an automatic quota-evasion mechanism.

## Official references

- [Gemini API Additional Terms of Service](https://ai.google.dev/gemini-api/terms)
- [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Google APIs Terms of Service](https://developers.google.com/terms)
- [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Google AI Developers Forum: project vs API-key limits](https://discuss.ai.google.dev/t/are-the-gemini-api-limits-per-project-account-or-per-key/92758)

## Audio quality evaluation

When authorization is confirmed, compare candidate models using the same approved Indonesian script:
- lexical accuracy, especially mathematical notation and numbers;
- natural Indonesian pronunciation and prosody;
- consistency across segment boundaries;
- controllability of teacher tone, emphasis and pauses;
- artifacts, clipping, silence and output completeness;
- regeneration consistency.

Store the exact script version and generation settings with every accepted audio asset.
