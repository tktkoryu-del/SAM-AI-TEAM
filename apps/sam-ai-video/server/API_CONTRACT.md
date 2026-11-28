# SAM AI VIDEO API contract and release gate

This document describes the current development-branch implementation. A route being implemented in source code does not mean it is deployed, configured, or ready for public use.

## Identity and authorization

- Local account registration and login are implemented under `/api/auth/register` and `/api/auth/login`.
- Both endpoints use atomic PostgreSQL-backed fixed-window rate limits shared across serverless instances: registration allows 5 attempts per client IP per 15 minutes. Login allows 10 attempts per client IP and 20 attempts per normalized email per 15 minutes, limiting both single-source and distributed guessing. On Vercel, the client IP is read from the edge-provided `x-real-ip` header and validated; arbitrary `x-forwarded-for` input is not trusted. Rate-limit keys (including email-based keys) are stored as SHA-256 digests; expired rows are pruned in bounded batches.
- Authenticated API handlers resolve the caller through the verified bearer token and the server-side user record. Client-supplied user IDs, roles, and balances are not authoritative.
- Local authentication is not an email-verification flow: registration/login responses currently report `emailVerified: false`. Do not treat this mode as production identity assurance without an explicit account verification policy.
- Admin authorization is server-side and deny-by-default. The first administrator must be provisioned through `docs/ADMIN_BOOTSTRAP.md`.

## Implemented routes in source

| Method | Route | Access | Current behavior |
|---|---|---|---|
| GET | `/api/health` | public | Reports database, auth, storage, provider credentials, approval flags, and readiness separately |
| POST | `/api/auth/register` | public, rate-limited | Creates a local account and issues a short-lived bearer token |
| POST | `/api/auth/login` | public, rate-limited | Authenticates a local account and issues a bearer token |
| GET | `/api/auth/me` | authenticated | Returns the verified caller's account identity |
| GET | `/api/me` | authenticated | Returns the caller's profile and wallet snapshot |
| GET | `/api/wallet` | authenticated | Returns caller-only available/reserved balances and recent ledger entries |
| GET, POST | `/api/generations` | authenticated | Lists caller jobs; submission validates, checks provider approval, and reserves credits transactionally before provider submission |
| GET | `/api/generations/:id` | owner | Polls only the caller's job; settles success/failure and stores successful output privately |
| POST | `/api/generations/estimate` | authenticated | Validates estimate requests; refuses unverified pricing |
| GET, POST | `/api/projects` | authenticated | Lists and creates caller-owned projects |
| GET, PATCH, DELETE | `/api/projects/:id` | owner | Reads, updates, or deletes only caller-owned projects |
| GET | `/api/assets` | authenticated | Lists caller-owned finalized assets |
| POST | `/api/assets/upload` | authenticated | Validates and stores private image bytes in PostgreSQL when database storage is enabled |
| POST | `/api/assets/upload-url`, `/api/assets/finalize` | authenticated/owner | Supabase signed-upload flow when configured |
| GET | `/api/assets/download` | owner | Streams caller-owned private asset bytes |
| POST | `/api/assets/download-url` | owner | Supabase signed-download flow when configured |
| GET | `/api/admin/overview` | admin | Returns server-authorized operational metrics |
| POST | `/api/admin/credits/grant` | admin | Performs an audited, idempotent internal credit grant |

No payment webhook or video-provider webhook route is currently mounted in `server/index.ts`. Do not describe webhook processing, subscriptions, checkout, or payouts as implemented.

## Wallet invariants

1. Credits are integer units; currency, if introduced, must use integer minor units.
2. Wallet reservation, ledger insertion, and generation-job insertion commit in one PostgreSQL transaction.
3. Wallet row locks serialize concurrent reservations for the same user.
4. Idempotency keys are scoped to the user/job operation and conflicting replays are rejected.
5. Failed/cancelled jobs return the unused reservation exactly once; successful jobs capture the settled amount.
6. Client-supplied prices, roles, balances, provider task IDs, and ownership claims are never authoritative.
7. A zero-cost provider may create a durable job without moving wallet balances or writing zero-value ledger entries.
8. Provider submission is a distributed operation: if the provider may have accepted a task but the response or task-ID persistence is lost, keep the reservation for reconciliation; do not automatically refund or resubmit.
9. Polling, output-download, and output-persistence errors are not terminal provider failures. Keep the job and reservation pending for a safe retry; refund only after an explicit terminal failure from the provider.

## Provider and payment safety gates

- Video generation requires both `VIDEO_GENERATION_ENABLED=true` and `VIDEO_GENERATION_BILLING_APPROVED=true`, plus valid server-side provider configuration.
- fal media tasks require both `FAL_MEDIA_ENABLED=true` and `FAL_MEDIA_BILLING_APPROVED=true`.
- Google video has separate `GOOGLE_VIDEO_ENABLED` and `GOOGLE_VIDEO_BILLING_APPROVED` gates.
- Provider credentials alone must never enable paid execution. Keep all approval flags unset until rates, account ownership, budget, and explicit operator approval are confirmed.
- Payments, subscriptions, checkout, and payouts remain disabled. No payment credentials or payment webhooks should be activated as part of this development task.

## Verified automated checks

On 2026-11-28, GitHub Actions run [46153497900](https://github.com/tktkoryu-del/SAM-AI-TEAM/actions/runs/46153497900) passed:
- TypeScript typecheck
- regular Vitest suite
- browser JavaScript syntax check
- PostgreSQL 16 integration suite: all 11 migrations applied and both wallet transaction tests passed

These are CI checks against an ephemeral PostgreSQL test database. They do not prove that the Render database is connected to the deployed service, that live authentication works, or that a provider can generate a video.

## Remaining release blockers

- Connect a dedicated non-production PostgreSQL database to a development/staging service and verify connectivity without touching production data.
- Run migrations and authenticated account/project/wallet/asset smoke tests against that isolated staging service.
- Decide and implement the production identity policy, including email verification and account recovery; do not assume local email/password accounts are verified.
- Complete browser/device QA, upload/download QA, live verification of Vercel client-IP headers and any custom proxy topology for auth rate limiting, retention policy, and security review.
- Verify video provider capabilities, actual rates, and budget before considering generation approval.
- Implement and test signed provider/payment webhooks only when those integrations are explicitly selected and approved.

## Current operational boundary

The existing Render web service is attached to `feat/sam-ai-video-mvp`, not `dev/sam-ai-video-staging`. Do not deploy this branch to that service. The available Render PostgreSQL resource is a separate free instance with an empty IP allowlist; the hosted Render query connection cannot reach it. Do not open its network allowlist broadly or use it as production storage to work around this limitation.
