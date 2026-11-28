# Production release gates

The current branch is a prototype and guarded backend scaffold. Do not enable public production traffic until every applicable gate below is evidenced by a passing test.

## Infrastructure
- [ ] Create and configure a dedicated Supabase project using asymmetric ES256 or RS256 JWT signing keys.
- [ ] Configure a PostgreSQL database and apply migrations 001 through 006 in order.
- [ ] Create a private Storage bucket; set OBJECT_STORAGE_BUCKET to its exact name.
- [ ] Configure server-only DATABASE_URL, DATABASE_SSL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_ISSUER, AUTH_AUDIENCE.
- [ ] Configure authentication redirect URLs and email confirmation for the final domain.
- [ ] Link the repository and apps/sam-ai-video root to a Vercel project only after owner approval.

## Auth, database, and storage
- [ ] CI passes npm install, npm run typecheck, and npm test.
- [ ] Verify sign-up, email confirmation, sign-in, expiry, wrong issuer/audience, suspended accounts, and admin authorization.
- [ ] Verify concurrent account provisioning, project owner isolation, and CRUD.
- [ ] Integration-test reserve/capture/refund and admin grants under concurrency, retries, and insufficient balance.
- [ ] Verify private upload/download, expired signed URLs, MIME/size mismatch, cross-user access denial, and stale pending upload cleanup.

## Video generation
- [ ] Select a provider after reviewing pricing, commercial terms, data retention, output rights, geographic support, Arabic voice/lip-sync, and reliability.
- [ ] Implement provider adapter, durable queue, callback signature verification, retry and timeout policy.
- [ ] Implement a versioned rate card and server-side estimate calculation.
- [ ] Integrate atomic credit reservation before submission and capture/refund on terminal outcomes.
- [ ] Test duplicate/out-of-order callbacks, provider failure, cancellation, timeout, and orphan jobs.
- [ ] Keep generation disabled until all tests pass.\n- [ ] For Agnes/fal video, require both VIDEO_GENERATION_ENABLED=true and VIDEO_GENERATION_BILLING_APPROVED=true; credentials alone must not authorize paid jobs.\n- [ ] For fal media (TTS, lip sync, music, subtitles), require both FAL_MEDIA_ENABLED=true and FAL_MEDIA_BILLING_APPROVED=true; credentials alone must not authorize paid jobs.

## Payments and operations
- [ ] Select a payment provider supported for the business jurisdiction and settlement bank.
- [ ] Implement verified webhooks, replay protection, reconciliation, refunds, chargebacks, and immutable ledger.
- [ ] Publish pricing, terms, privacy, refund, support, and data deletion policies.
- [ ] Configure monitoring, backups, restore drill, security review, accessibility, mobile/browser QA, and load tests.
- [ ] Obtain explicit approval before enabling paid services, accepting payments, merging to main, or deploying publicly.

## Current evidence
No live Supabase database, private bucket, video provider, payment provider, or linked Vercel project has been configured in this repository workflow. These items remain blocked on service setup and owner approval; no live production test is claimed.
