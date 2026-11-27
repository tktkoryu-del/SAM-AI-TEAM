# SAM AI VIDEO — Security baseline

## Current state
This repository contains a static UI prototype only. It does not accept accounts, payments, private uploads, or video-generation requests. The browser image preview uses a temporary object URL and does not upload the image.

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
