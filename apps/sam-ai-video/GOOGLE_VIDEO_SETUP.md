# Google video provider (disabled by default)

SAM AI VIDEO can route its existing authenticated generation-job flow to Google's Gemini Omni video model on Gemini Enterprise Agent Platform.

## Safety defaults

- Set `VIDEO_PROVIDER=google` only when intentionally selecting Google.
- Billable generation remains blocked unless BOTH `GOOGLE_VIDEO_ENABLED=true` and `GOOGLE_VIDEO_BILLING_APPROVED=true`.
- Do not set either approval flag until the project owner has reviewed Google's current pricing and explicitly approved paid generation.
- This integration does not use a Google Flow browser session or the Flow consumer UI.

## Required server-side configuration

- `GOOGLE_CLOUD_PROJECT`: Google Cloud project ID.
- `GOOGLE_APPLICATION_CREDENTIALS_JSON`: service-account JSON stored as a Render secret (preferred), OR `GOOGLE_APPLICATION_CREDENTIALS`: path to a mounted service-account JSON file.
- `GOOGLE_VIDEO_MODEL`: optional; defaults to `gemini-omni-1.2-flash`.
- `VIDEO_PROVIDER=google`: selects the provider, but does not authorize paid generation.
- `GOOGLE_VIDEO_ENABLED` and `GOOGLE_VIDEO_BILLING_APPROVED`: keep unset/false until explicit owner approval.

The service account needs the minimum IAM permissions required to invoke Gemini Enterprise Agent Platform interactions. The project must have the relevant API enabled. Google Cloud billing may be required for video generation; the application intentionally does not enable billing or generation.

## Runtime behavior

- POST `/api/generations` submits a background video interaction after the two approval flags are enabled.
- GET `/api/generations/:id` polls the interaction and stores completed MP4 bytes as a private SAM asset.
- POST `/api/generations/estimate` reports that Google generation requires final approval and does not invent a free estimate.
- The existing UI and job API shape are preserved; no UI labels or buttons are changed.

## Current status

Code is staged on `feat/google-video-provider-disabled`. No Render environment variables were changed, no production deploy was triggered, no Google Cloud API was called, and no video generation or billing was initiated.
