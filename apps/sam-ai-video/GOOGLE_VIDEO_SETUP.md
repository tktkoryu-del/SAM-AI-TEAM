# Google Veo 3.1 provider for SAM AI VIDEO

This adapter uses the official Google Cloud Vertex AI Veo 3.1 API. It is not a Google Flow integration and does not use Flow credits. Customers use the SAM interface only: SAM submits the job server-side, polls the operation, receives the MP4 bytes, and stores the result as a private SAM asset.

## Supported API

- Model IDs: `veo-3.1-generate-001` (default) or `veo-3.1-fast-generate-001`.
- Region: `us-central1`.
- REST submit: `POST /v1/projects/{project}/locations/us-central1/publishers/google/models/{model}:predictLongRunning`.
- REST poll: `POST /v1/projects/{project}/locations/us-central1/publishers/google/models/{model}:fetchPredictOperation`.
- Duration: 4, 6, or 8 seconds.
- Aspect ratios: 16:9 or 9:16.
- Resolution: 720p for this initial integration.
- Output: inline Base64 MP4 (no Cloud Storage bucket required by this implementation).

Official Google guide: https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/video/generate-videos-from-text

## Required setup (owner action)

1. Select or create a Google Cloud project.
2. Enable the Vertex AI / Agent Platform API.
3. Ensure the project has an active billing account and check the current Veo rate before authorizing production.
4. Create a service account with the minimum Vertex AI permissions required to invoke the Veo model.
5. Store the service-account JSON as a Render secret; never put it in the browser or source control.

## Render environment variables

The following configuration is intentionally NOT activated by this code change:

- `GOOGLE_CLOUD_PROJECT`: Google Cloud project ID.
- `GOOGLE_APPLICATION_CREDENTIALS_JSON`: service-account JSON stored as a secret.
- Region is pinned to `us-central1` in the server adapter (the documented Veo region).
- `GOOGLE_VIDEO_MODEL=veo-3.1-generate-001` (optional).
- `GOOGLE_VIDEO_CREDITS_PER_SECOND`: owner-approved SAM credit reservation rate; must be a positive integer.
- `VIDEO_PROVIDER=google`: select Veo for new generation jobs.
- `GOOGLE_VIDEO_ENABLED=true` and `GOOGLE_VIDEO_BILLING_APPROVED=true`: explicit provider-level billing approval.
- `VIDEO_GENERATION_ENABLED=true` and `VIDEO_GENERATION_BILLING_APPROVED=true`: existing global generation approval gates.

All approval flags must remain false/unset until the owner explicitly authorizes billable generation and approves the SAM credit rate. Without those flags and the rate card, the API rejects the request before creating a job, reserving credits, or contacting Google.

## Security and billing controls

- Credentials are server-side only and OAuth tokens are never sent to the browser.
- The operation name is validated against the configured project, region, and model before polling.
- The API stores the returned MP4 in the user's private SAM asset store; the browser sees only the SAM job and asset endpoints.
- A provider failure settles the SAM job as failed and releases reserved SAM credits through the existing idempotent settlement service.
- The Google integration tests mock OAuth and HTTP responses. They do not call Google and do not incur charges.
- A real video generation test is deliberately not performed until the owner separately approves billable use.

## Current rollout state

Code integration and mocked tests can be deployed to staging with the provider disabled. No Google credentials are created, no Render secrets or billing flags are changed, no API request is sent to Google, and no paid generation is enabled by this integration change.
