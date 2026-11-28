# Google Gemini Omni video provider (disabled by default)

SAM AI VIDEO uses the official Gemini Interactions API with the Gemini Omni 1.2 Flash video model. This is an API integration; it does not automate Google Flow or expose Google pages to SAM customers.

## Important pricing and free-tier note

Google's current Gemini API pricing lists Gemini Omni Flash video generation as unavailable on the Free Tier. Do not promise free videos per new Google account and do not create multiple accounts to evade quotas. Paid generation is billed by output video tokens. Review the live pricing before enabling the provider:
- https://ai.google.dev/gemini-api/docs/pricing
- https://aistudio.google.com/docs/omni

## Safety defaults

- Keep `VIDEO_PROVIDER` unchanged until the owner deliberately chooses Google.
- Generation is blocked unless BOTH `GOOGLE_VIDEO_ENABLED=true` and `GOOGLE_VIDEO_BILLING_APPROVED=true`.
- Never set either approval flag before the project owner reviews current pricing and explicitly approves paid generation.
- No Google request is made while these flags are absent or false.

## Required server-side configuration

- `GEMINI_API_KEY`: Gemini API key stored as a Render secret. Never expose it to browser code or send it in chat.
- `GOOGLE_VIDEO_MODEL`: optional; defaults to `gemini-omni-1.2-flash`.
- `VIDEO_PROVIDER=google`: selects the provider but does not authorize paid generation.
- `GOOGLE_VIDEO_ENABLED` and `GOOGLE_VIDEO_BILLING_APPROVED`: both remain unset/false until explicit owner approval.

## Runtime behavior

- POST `/api/generations` calls the official `POST /v1beta/interactions` endpoint with URI video delivery.
- SAM stores the returned Google file ID in the user's generation job.
- GET `/api/generations/:id` checks the Google Files API state and, once ACTIVE, downloads the MP4 server-side into the user's private SAM asset storage.
- The browser receives only the SAM job state and private SAM download URL; it does not receive the Gemini API key or Google file URL.
- The existing studio labels and buttons are preserved.
- The Google provider is billable; the adapter is not enabled in production.

## Current status

The API adapter has been corrected to the documented Gemini Interactions and Files API contract, but it has not been typechecked or integration-tested against a live Google project. No Render environment variables were changed, no Google API request was sent, no generation was started, and no billing was enabled.
