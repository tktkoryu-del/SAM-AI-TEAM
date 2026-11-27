# SAM AI VIDEO — Integration readiness

**Checked:** 2026-11-27  
**Branch:** `sam-ai-video-foundation`

## Verified environment state
- The GitHub repository and prototype branch are accessible.
- The static UI and dependency-free smoke checks are committed.
- The connected Runway Dev account identity check succeeded.
- The connected Runway Dev account currently returns **zero owned Public API projects**.
- No Vercel project was returned by the connected Vercel workspace inspection performed for this project.

## Consequence
A real Runway model cannot be selected or validated for this application until a Public API project is available. Model IDs, endpoint schemas, available durations/aspect ratios, and current credit rates must be read from that specific project's live model catalog; they must not be guessed from public marketing pages.

## Safe work completed without billing
- No project was created in Runway.
- No API key was requested, copied, or stored in the repository.
- No generation task was submitted and no credits were consumed.
- The browser prototype does not upload source images to a third party.
- The app's login and generation controls explicitly disclose that they are preview-only.

## Required integration gate
1. A Runway Public API project must be available to the connected account.
2. The project owner must configure `RUNWAYML_API_SECRET` only in a server-side secret manager (never in browser code or Git).
3. Inspect that project's live model catalog and current endpoint schema.
4. Implement a server-side provider adapter using the official SDK and validated request fields.
5. Check the project's credit balance immediately before any approved billable verification.
6. Run one end-to-end generation only after explicit approval for the potentially billable call.

## Hosting gate
A deployable application project and a hosting target must be configured. No public deployment has been created by this work.

## Database design progress
- Added `database/002_job_audit_and_usage.sql` as a reviewed design migration for append-only generation job events and deduplicated provider usage observations.
- Added the composite `generation_jobs(id, user_id)` unique key required to enforce user/job ownership in the event table.
- These SQL files remain design artifacts; no database instance was provisioned and no migration was applied.


## Follow-up verification — 2026-11-27
- GitHub Actions run `46035843545` completed with conclusion `success` on commit `bc59958686bafb9fca47b32ad39e1216d11dbef8`.
- The run executed client JavaScript syntax checks, UI smoke tests, backend syntax checks, backend API tests, and completed all steps successfully.
- The connected Vercel account returned zero projects when queried again.
- The connected Runway Dev account returned zero owned Public API projects when queried again.
- Render exposed one workspace named `Mohammad's workspace`. Its services were not inspected because the workspace must first be explicitly selected by the owner; no resources were created or changed.
- The feature branch remains `sam-ai-video-foundation`; the repository default branch was not modified in this follow-up.

## Current next gate
Before inspecting Render services or creating any hosted resource, the owner must explicitly confirm which Render workspace may be used. Until then, continue only with branch-local code, documentation, and automated tests.


## Wallet foundation update — 2026-11-27
- Added a process-local wallet reference service with integer-only grants/spends, per-user balances, immutable ledger snapshots, insufficient-credit rejection, and idempotent replay protection.
- Added unit tests for balance changes, overspending, user isolation, and idempotency conflicts.
- Added a proposed PostgreSQL SECURITY DEFINER wallet mutation function. It serializes idempotency keys, locks the wallet row, checks available balance, and writes the ledger entry and wallet balance atomically.
- Added CI contract checks for the SQL security boundary. The SQL has NOT been executed against PostgreSQL; concurrency, role grants, SECURITY DEFINER ownership, and RLS behavior remain unverified against a live database.
- Latest verified GitHub Actions run: 46039431898, commit 1958a02add2bfedb800434bb8d81bd669cfc4b9a, conclusion success.
- The Render workspace previously inspected contained no services, PostgreSQL instances, or Key Value instances. No cloud resources were created.

## Remaining production blockers
1. No provisioned PostgreSQL database and no applied migrations.
2. No real identity provider or production session verification.
3. No private object storage, upload validation service, or background job queue.
4. No owned Runway Public API project, validated model, or provider secret configured server-side.
5. No payment merchant account eligibility check, webhook integration, or sandbox payment test.
6. No Vercel project or production hosting configuration.
7. No production domain, email delivery, monitoring, backups, privacy/terms pages, or security/load/end-to-end verification.

The current branch is a tested development foundation, not a production-ready public service. Continue branch-local implementation and testing; do not claim public launch readiness until each blocker is closed and the owner approves external provisioning, billable provider tests, and deployment.


## Credit reservation lifecycle update — 2026-11-27
- Added a process-local reservation reference adapter covering reserve, settle, and release transitions.
- Settlement supports zero-cost jobs, refunds unused reserved credits, and rejects actual usage above the reserved amount.
- Reservations are owner-scoped, idempotent, and can be finalized only once; tests cover insufficient balance, cross-user access, duplicate replay, conflicting idempotency keys, release, settlement, and zero-cost settlement.
- Updated the API contract to require exactly one terminal transition and transactional enforcement in the production database.
- Latest verified CI run: 46040010110, commit 028f593521b2c0efd79c0a9113663471430c0488, conclusion success.
- This adapter is process-local test code. It is not connected to real generation jobs or a persistent ledger; no PostgreSQL transaction or provider settlement has been exercised.


## Generation workflow orchestration update — 2026-11-27
- Added a process-local workflow service joining generation job state with credit reservation: create/queue, mark processing, settle on success, release on failure, and owner-scoped retrieval.
- Added tests for idempotent creation/finalization, changed-payload conflicts, terminal-state enforcement, insufficient credits, cross-user access, successful settlement, and failure release.
- The first CI run exposed a test expectation mismatch between idempotency conflict and finalized-job conflict. The assertion was corrected to test both conditions independently.
- Latest verified CI run: 46040386796, commit 1542de46664151c373f3937fbe625b96772a10d1, conclusion success.
- The workflow remains an in-memory reference and is not wired to the HTTP endpoint, persistent database, worker queue, or video provider. No production generation or real credit charging is enabled.


## Workflow hardening follow-up — 2026-11-27
- Fixed internal reservation/settlement/release idempotency key construction by deriving bounded, user-scoped SHA-256 keys. This preserves the public 128-character idempotency-key contract without overflowing the internal reservation repository's key limit.
- Failure finalization now requires a non-empty string reason and enforces a 120-character maximum before releasing reserved credits. Invalid reasons leave the reservation untouched.
- Added regression tests for a 128-character creation key and invalid/overlong failure reasons, including verification that rejected failure input does not mutate the credit balance.
- GitHub Actions run 46040989565 completed successfully on commit 16c13664e75f02b521b363c3c8a296976b9e99bd. Client syntax checks, UI smoke tests, backend syntax checks, and backend API tests all passed.
- These changes remain process-local reference behavior. They do not resolve crash recovery, multi-process concurrency, database atomicity, or real provider integration.
