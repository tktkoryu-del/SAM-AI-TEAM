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


## Deep integration research and provider boundary — 2026-11-27

### Live account inventory (read-only checks)
- Vercel account returned zero projects.
- Render workspace `tea-dc0cg1kipgvc738mbmi0` returned zero services, zero Postgres instances, and zero Key Value instances.
- Runway Developer account returned zero owned Public API projects. Therefore no Runway project model list, model rate, or provider task can be validated for this application.
- A fal model-catalog connection is available for read-only model selection and documentation. No generation was submitted and no provider credits were consumed.

### Current provider research (catalog and docs only; not a production integration)
- fal's live model selection returned `minimax/h3-max/text-to-video` and `minimax/h3-max/image-to-video` as current candidates. Their published schemas support prompt-based generation and still-image input respectively, with duration up to 15 seconds and 480P/768P options (H3 Max text-to-video also lists 1080P refinement). The connected catalog surfaced a base rate of USD 0.0375 per second; actual cost can change with resolution/audio/options, so this is not a fixed quote.
- fal's current lip-sync recommendation returned `fal-ai/sync-lipsync/v3`, priced in the connected catalog at USD 8 per minute. Its schema requires an input video and audio, but does not prove Arabic language support. Arabic lip-sync remains an unverified acceptance requirement and must be manually tested on representative Arabic speech before being advertised.
- fal queue supports asynchronous submission and signed webhooks. Its documentation describes Ed25519 verification using JWKS, request ID/user ID/timestamp/signature headers, raw-body hashing, and a ±5-minute timestamp window. Production integration must implement this verification, replay protection, and idempotent event handling before accepting status changes.
- fal's own documentation warns that request-history storage controls and CDN media retention are separate. The application must copy completed output into its own private storage under an explicit retention policy; never rely on temporary provider URLs as durable user assets.
- Replicate documents API prediction inputs/outputs/logs and output files are deleted after one hour by default. This reinforces immediate durable copying when using that provider.
- Runway's official API documents text-to-video and task-based APIs, but the connected account currently has no owned Public API project. It cannot be selected as the active production provider until an owned project and model access are available.
- Provider choice for the first implementation: build a vendor-neutral server-side adapter, use fal as the first candidate after credentials are supplied through server secrets and Arabic lip-sync is validated. Keep Runway/Replicate as later adapters rather than hard-coding a vendor into job or wallet tables.

### Recommended infrastructure decisions (not provisioned)
- PostgreSQL is the source of truth for users, jobs, credit ledger, reservations, provider task IDs, webhook inbox, payment events, and admin audit.
- Use one DB transaction for credit reservation + job/outbox creation, and one transaction for terminal job state + settlement/release + ledger writes. A worker claims jobs with leases/locking; expired leases are reconciled after crashes. Do not split finalization into independent in-memory mutations.
- Use a managed authentication service with Google OAuth and email sign-in, verify JWTs server-side, and enforce owner scoping with database RLS. Supabase Auth documents password, magic link, OTP, social sign-in and JWT/RLS integration; project creation and configuration are still required.
- Use private object storage (Cloudflare R2 or equivalent S3-compatible storage) with short-lived signed upload/download URLs, content-type/size checks, malware/media validation, and server-side ownership checks. Keep provider credentials and storage secrets server-only.
- Use a durable queue/worker for video generation; web requests should create a job and return a job ID, not wait for video rendering.
- Render Free is preview-only: its web service sleeps after 15 minutes idle, local filesystem is ephemeral, and Free Postgres expires after 30 days with no backups. Do not use these tiers for production user data or billing. No Render resources have been created.

### Payments and Turkish merchant eligibility
- iyzico's official merchant application checklist requires a usable website with product/pricing, privacy policy, distance sales contract, delivery/returns policy, About and Contact pages, SSL, and identity/business/bank documentation including IBAN proof. This means payment activation cannot be the first build step; the public legal and pricing pages and merchant eligibility must be ready first.
- iyzico offers recurring subscriptions, but its documentation says the subscription feature is a paid add-on after an initial free period and subscription payments are card-only. Its subscription webhook uses `X-IYZ-SIGNATURE-V3`; verify the signature and retrieve/check the current subscription/payment state before granting credits.
- iyzico states that its standard merchant settlement schedule is weekly with a two-day block before transfer to the merchant bank account, subject to account/product terms. Confirm the actual merchant agreement and fees before relying on a payout schedule.
- Paddle's supported-supplier list does not list Türkiye among excluded countries, but its payout currencies do not include TRY; its help center says payouts are monthly, have a minimum threshold, and a bank may convert the received currency. Eligibility and Turkish bank acceptance must be confirmed with Paddle before implementation.
- Stripe's current global availability list does not include Türkiye. Do not build a Turkish merchant flow on the assumption that a Turkish entity can open a standard Stripe account.
- Payment provider recommendation: prioritize iyzico subject to approved merchant status and business documentation; treat Paddle as a cross-border alternative requiring written confirmation of Turkish supplier and bank payout acceptance. Do not activate live payments or store card data in SAM AI VIDEO.

### Privacy, safety, and compliance gates
- Türkiye's KVKK Article 9 was amended in 2024. International transfers require an applicable transfer condition and adequacy decision or appropriate safeguard; standard contracts have a five-business-day notification requirement. Hosting, auth, model provider, analytics, email, and support vendors must be mapped before real user media/personal data is processed.
- Publish privacy notice, terms, cancellation/refund policy, content policy, data retention/deletion policy, and contact/legal operator details before merchant review.
- Add prompt/input moderation, abuse reporting, rate limits, upload validation, per-user spending caps, and admin audit before public access.

### Code delivered in this branch
- Added `createVideoProviderAdapter`, a server-side provider boundary that validates provider identity and injected functions, requires bounded idempotency keys, normalizes queued/processing/succeeded/failed task states, and rejects unsafe/non-HTTPS output URLs or success states without an output URL.
- Added regression tests for normalized submission/polling, malformed states, unsafe URLs, missing output URLs, and invalid identifiers/keys.
- CI run 46041297708 passed on commit 009038a0be39174d5a2a8b4ad5299837adaa7146.
- This is a tested adapter contract, not a live fal/Runway/Replicate integration. No provider request, media upload, credit charge, payment, cloud resource creation, or deployment occurred.


## Provider orchestration and local studio integration — 2026-11-27
- Added a process-local provider coordinator that connects the credit reservation workflow to the normalized provider adapter: reserve estimate, submit with a stable job-derived provider idempotency key, poll task state, persist output before settling, and release on definite provider submission/failure.
- Successful workflow records now retain a validated credential-free HTTPS output URL. Invalid URLs cannot finalize a job or settle its reservation.
- Added tests for coordinator success/processing/failure, storage failure before settlement, output URL validation, and durable output metadata.
- The studio Generate button now calls the local mock API, displays the returned job ID, and explicitly tells the user that no video is generated, no image is uploaded, and no credits are charged. The selected image remains browser-local.
- The local Node server now serves the HTML, JS, and CSS from the same origin as the mock API on `127.0.0.1:8787`; the README now directs local users to open that address rather than opening the HTML file directly.
- GitHub Actions run 46041693815 is the regression run for commit 5ca2d8185c6232613286accb666b51b0a2fe98dd; check its final conclusion before treating this commit as verified.
- This coordinator and storage callback are process-local reference contracts. No actual provider request, provider billing, image upload, durable object storage, database transaction, or production webhook processing is enabled.


## fal webhook verification helper — 2026-11-27
- Added a pure Node.js verifier for fal's documented Ed25519 webhook scheme. It validates required headers, timestamp freshness (default ±300 seconds), raw-body SHA-256 digest, and the signature against supplied JWKS Ed25519 public keys.
- Added a cryptographic regression test using a generated Ed25519 key pair; it verifies a valid request, rejects a tampered body, rejects stale timestamps, and rejects missing headers.
- CI initially caught a test-fixture canonicalization error (the fixture used a literal backslash-n instead of newline separators). The fixture was corrected to match the documented message format.
- GitHub Actions run 46041851674 passed on commit d3a8e95c570a4653a5fafdba9fe3685312a1a575.
- This is a verification helper only. JWKS retrieval/cache rotation, a raw-body webhook HTTP route, persistent webhook inbox, replay/idempotency storage, and atomic DB state transitions are not yet implemented or tested against a live provider.


## Arabic voice and lip-sync provider verification — 2026-11-27
- Read-only HeyGen capability lookup confirms Arabic TTS voice engines are available in the connected workspace (including ElevenLabs v3/v4 and HeyGen Voice 1). The current workspace is on the Free plan and reports 0 of 3 video allowances remaining and 0 of 1 Video Agent allowance remaining; no video was created.
- HeyGen's live translation-language lookup lists Arabic and dialects including Arabic (Syria), but Arabic is absent from `available_on_current_plan` for the connected Free plan. Therefore Arabic video translation/lip-sync through that feature is not currently available on this plan, despite being in the overall language catalog.
- HeyGen's documented `create_lipsync` API accepts an existing video and replacement audio. A possible later pipeline is H3 Max text/image-to-video -> Arabic TTS audio -> lip-sync. This path is not tested, and the account's zero remaining video allowance prevents a no-cost end-to-end validation now.
- fal's read-only account check reports `balance_exhausted`; model browsing and pricing remain available, but uploads and generation are blocked. No fal generation or upload was attempted. Do not retry until the account owner independently resolves the billing block.
- Arabic speech is therefore technically supported by available voice engines, but final Arabic lip-sync quality and end-to-end generation remain unverified. Do not advertise the feature as production-ready until a representative Arabic sample passes human review.


## HeyGen connected-account capability check — 2026-11-27
Read-only account and capability checks:
- Connected HeyGen plan: Free. The account reports 0 of 3 monthly videos remaining, 0 of 1 Video Agent videos remaining, and 1 of 1 digital-twin allowance remaining. The plan allowance resets at 2026-11-30T23:59:59Z. No generation was started and no credits were consumed.
- Voice capability catalog lists Arabic (`ar`) voice engines Cartesia (Sonic 3.6/3.5), ElevenLabs (Multilingual v2, Turbo v2.5, v3, v4), Fish (S2.1 Pro/S2 Pro), Starfish, and HeyGen Voice 1. Turkish (`tr`) also lists Cartesia, ElevenLabs, Fish, Starfish, and HeyGen Voice 1. Actual voice availability can still depend on workspace voice ownership/setup.
- Video-translation language catalog includes Arabic and regional variants, but the `available_on_current_plan` list does not include Arabic. Turkish is included in the current-plan translation list. Therefore do not advertise Arabic video translation/lip-sync as enabled on this connected Free plan based solely on catalog presence.
- HeyGen's translation workflow defaults to recreating the source speaker's voice and synchronizing lip movement. It requires explicit user authorization and rights to the speaker's voice/likeness before submitting. No such job was submitted.
- HeyGen can create a talking-photo video from a human face image, but this is distinct from full scene animation for mascots/animals/non-human characters. The current project requires scene-level video generation for animated characters; use a video model for those scenes, and treat HeyGen talking-photo as a separate optional human-presenter path.
- Since the connected HeyGen Free account currently has zero remaining video allowance, it is not a viable source for a real production demo right now. Do not start paid upgrades or use the remaining digital-twin allowance without explicit approval and a defined consent workflow.


## Local preview API abuse guard — 2026-11-27
- Added a process-local fixed-window rate limiter to the preview generation route: 20 requests per source IP per 60 seconds, with HTTP 429 and a `Retry-After` response header.
- Added deterministic unit coverage for per-key isolation/window reset and an HTTP integration test for the 21st request.
- GitHub Actions run 46042209234 passed on commit 83ec82c07705d3bbf7160e3f22cf3cb6c293038f. Client syntax, static smoke tests, backend syntax, and backend API tests all passed.
- This in-memory limiter is only a local prototype guard. Production must use a shared distributed limiter (e.g. Redis/managed KV) and edge/WAF controls; a process restart resets the current limiter.


## Additional hardening — 2026-11-27
- Bounded the local in-memory rate limiter to 10,000 active client keys, added expiry eviction, and made capacity exhaustion fail closed. This prevents unbounded map growth from rotating client addresses in the local prototype.
- Added pre-persistence validation for provider output URLs: HTTPS only, no credentials, no localhost/local hostnames, no literal IPv4/IPv6 hosts, no fragments, and a 2,048-character limit.
- The storage adapter contract explicitly requires a production CDN hostname allowlist plus DNS resolution/IP pinning to prevent DNS-rebinding SSRF; URL syntax checks alone are not a production SSRF defense.
- Added regression tests proving unsafe output URLs are rejected before the storage callback and do not settle reserved credits.
- CI initially caught a stale exact-object expectation after adding a rate-limit rejection reason; the test was updated to the new contract.
- Latest passing GitHub Actions run: 46042719299, commit ea888b824b26fb986f35df209ee7ad9b2410e5e6, conclusion success.
- The prior failing runs (46042594426, 46042608117, 46042658145, 46042679954) are superseded by the passing run above; the branch's current HEAD is tested.


## PostgreSQL wallet RLS review — 2026-11-27
- Deep review found a production-critical mismatch: migration 004 forces RLS on wallets and credit_ledger, while the SECURITY DEFINER wallet mutation function in migration 005 previously had no UPDATE policy for wallets or INSERT policy for credit_ledger. Under FORCE RLS, the function would therefore fail unless it used a BYPASSRLS owner, which is not the intended security model.
- Corrected the design by adding narrowly scoped row policies for wallet UPDATE and ledger INSERT tied to the transaction-local authenticated user ID, and by rejecting any function argument whose user ID differs from that transaction identity.
- This keeps the function owner subject to RLS and avoids requiring BYPASSRLS. The API runtime must still have no direct mutation grants; only the controlled SECURITY DEFINER function path should have the necessary table privileges.
- Added static CI assertions for the policies and actor check. This is a source-level contract check only; it does not prove PostgreSQL role ownership, grants, migration ordering, or runtime RLS behavior. A live PostgreSQL migration/integration test remains a production gate.
