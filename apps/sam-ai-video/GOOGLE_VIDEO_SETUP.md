# Google Cloud Gemini video provider (disabled by default)

> **Important: this is NOT Google Flow integration.** Google Flow is a separate creator-facing web app and Google does not publish an official public Flow API or API key. This adapter calls the Google Cloud Gemini Enterprise Agent Platform Interactions API; it does not use Flow credits, sign in to Flow, or operate the Flow website. Do not label this as a Google Flow connection.

SAM AI VIDEO contains a server-side adapter prototype for Gemini video through the Google Cloud Gemini Enterprise Agent Platform Interactions API. It is a separate, potentially billable API path. Customers stay inside SAM; the server submits the job, polls its interaction, and stores the resulting MP4 as a private SAM asset.

For the official Flow access requirements and supported plans, see https://support.google.com/flow/answer/16353333. For Flow data and usage, see https://support.google.com/labs/answer/17025472. Until Google publishes a supported Flow API, a direct automated Flow integration cannot be implemented safely as a supported server-to-server connector. The safe free workflow is to open Flow in the user's own signed-in browser and import the finished output into SAM; this is a manual handoff, not an API integration.

## Pricing and free tier

Do not promise free video generations for each new Google account. Google Cloud video generation requires a Google Cloud project and Agent Platform API; new-account trial credits may be available to eligible accounts but do not guarantee free video generation. Review current pricing and trial eligibility before enabling paid generation:
- https://cloud.google.com/gemini-enterprise-agent-platform/pricing
- https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/video/generate-videos-from-text

## Server secrets and settings

- `GOOGLE_CLOUD_PROJECT`: Google Cloud project ID.
- `GOOGLE_APPLICATION_CREDENTIALS_JSON`: service-account JSON stored as a Render secret. Never expose it in browser code or chat.
- Alternatively, `GOOGLE_APPLICATION_CREDENTIALS`: path to a service-account JSON file available to the server.
- `GOOGLE_VIDEO_MODEL`: optional; defaults to `gemini-omni-1.2-flash`.
- `GOOGLE_VIDEO_LOCATION`: optional; defaults to `global`.
- `VIDEO_PROVIDER=google`: selects this provider but does not authorize generation.
- `GOOGLE_VIDEO_ENABLED=true` AND `GOOGLE_VIDEO_BILLING_APPROVED=true`: both are required, and remain unset/false until the project owner explicitly approves paid generation.

The service account needs permission to invoke the Agent Platform model and the Agent Platform API must be enabled for the project.

## API behavior

- The server obtains an OAuth access token using Application Default Credentials and the cloud-platform scope.
- POSTs to `https://aiplatform.googleapis.com/v1beta1/projects/{project}/locations/{location}/interactions` with `background=true`, `store=true`, and inline video delivery.
- Polls the interaction endpoint until its status is completed or failed.
- On completion, decodes the returned MP4 bytes and stores them in the user's private SAM asset storage.
- The browser receives only the SAM job status and private SAM download URL; it does not receive Google credentials or provider URLs.

Inline delivery avoids requiring a separate Google Cloud Storage bucket. The current server storage limit is 100 MiB per video. Video bytes are stored in the private Postgres asset row; this is a bounded MVP storage path, not an external object-storage integration, and database capacity/backup costs must be reviewed before production use.

## Safety state

The provider is disabled by default. No Render environment variables were changed, no Google API request was sent, no video was generated, and no billing was enabled during this code update. Automated typecheck, unit tests, and browser JavaScript syntax checks are run by GitHub Actions. A live Google integration test remains pending and requires explicit owner approval for billable API use.
