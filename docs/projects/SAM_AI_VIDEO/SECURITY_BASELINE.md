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

## Database tenant-isolation design added
The development SQL now includes a proposed RLS baseline for user-owned records. It uses a transaction-local `app.user_id` setting read by `sam_private.current_user_id()`, enables and forces RLS on the relevant tables, and intentionally leaves payment events and admin audit logs without end-user policies (default deny).

This is still an un-applied migration design, not a verified security boundary. Before use:
- Validate the SQL against the supported PostgreSQL version in a disposable database.
- Create a non-owner runtime role without `BYPASSRLS`; the application role must not own protected tables.
- Set identity only from trusted server-side authentication, inside each transaction with transaction-local scope.
- Verify connection-pool isolation and test cross-tenant SELECT/INSERT/UPDATE/DELETE attempts.
- Add separately reviewed privileged procedures for payment processing, ledger mutation, and admin operations; do not grant broad table access.


## Wallet transaction boundary added (design, not deployed)
A proposed sam_private.apply_credit_entry(...) SECURITY DEFINER function now serializes idempotency keys, locks the wallet row, rejects insufficient balance, and writes the immutable ledger entry and resulting wallet balance in one database transaction. Public execution is revoked; only a dedicated reviewed server-side service role may receive EXECUTE.

Before production use, create a non-login function-owner role with only the required table privileges and an explicitly reviewed RLS execution strategy. The API runtime role must remain non-owner and without BYPASSRLS. Do not expose the function to browser/anonymous roles. Validate replay semantics, concurrent spend behavior, overflow, grants, and RLS behavior against a disposable PostgreSQL instance; the current CI checks SQL contracts only and does not execute PostgreSQL.
