# SAM AI VIDEO — Security baseline

## Current state
The development branch contains a static trilingual UI prototype and a dependency-free local mock API. The mock API binds to loopback only, stores jobs and idempotency records in process memory, and explicitly reports that generation is disabled. It is not a production backend and must not be exposed publicly.

The prototype does not accept accounts, payments, or private uploads, and it does not call a video provider. The browser image preview uses a temporary object URL and does not upload the image. Automated checks cover UI smoke behavior and mock API validation, idempotency, job retrieval, malformed JSON, unknown routes, and request-size limits.

## Non-negotiable controls before backend launch
- Keep provider, database, OAuth, and payment secrets in server-side secret storage only.
- Never put private API keys in browser JavaScript, HTML, static hosting variables, or Git history.
- Require authenticated ownership checks for every project, asset, job, and download.
- Use private object storage and short-lived signed URLs; do not expose bucket listing.
- Validate file size, MIME signature, dimensions, and decodeability server-side; malware-scan uploads where supported.
- Enforce per-user and global quotas before creating provider jobs.
- Make job creation idempotent; persist provider request IDs and state transitions.
- Use a transactional credit ledger. Never trust client-supplied prices, balances, or user IDs.
- Verify payment webhook signatures and deduplicate event IDs before changing entitlements.
- Rate-limit authentication, upload, generation, and expensive endpoints.
- Apply least-privilege admin roles, MFA, audit logs, and alerting.
- Define retention, deletion, backup, and incident-response procedures.
- Publish terms, privacy disclosures, AI-output limitations, and content/rights rules before public launch.

## Release blockers
- No real provider adapter or tested cost model.
- No authentication or authorization implementation.
- No persistent database, private storage, or job queue.
- No payment provider eligibility review or sandbox verification.
- No security, privacy, load, or end-to-end test report.
