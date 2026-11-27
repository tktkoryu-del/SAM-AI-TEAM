# SAM AI VIDEO — release readiness checklist

This checklist is the release gate. A green code review or a successful static build alone does not mean the product is production-ready.

## 1. Infrastructure configuration
- [ ] Create a dedicated Supabase project and enable email confirmation.
- [ ] Create a PostgreSQL database/pooler and apply migrations 001 through 006 in order.
- [ ] Configure a private Storage bucket matching OBJECT_STORAGE_BUCKET.
- [ ] Set server-only DATABASE_URL, DATABASE_SSL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_ISSUER, AUTH_AUDIENCE, and OBJECT_STORAGE_BUCKET.
- [ ] Configure auth redirect URLs for the final production domain.
- [ ] Configure the Vercel project root to apps/sam-ai-video and link the intended GitHub repository/branch.
- [ ] Confirm no service-role or provider secret appears in client bundles, git history, or public environment variables.

## 2. Database and auth verification
- [ ] Run npm ci, npm run typecheck, and npm test in CI.
- [ ] Test sign-up, email confirmation, sign-in, sign-out, expired token, invalid issuer/audience, suspended user, and ordinary-user admin denial.
- [ ] Test account provisioning and wallet creation under concurrent first sign-ins.
- [ ] Test project owner isolation and CRUD.
- [ ] Test wallet reserve/capture/refund under concurrent transactions, retries, and insufficient balances.
- [ ] Confirm audit records for admin credit grants.

## 3. Private storage verification
- [ ] Test signed upload with PNG, JPEG, and WEBP.
- [ ] Test unsupported MIME, oversized payload, zero-byte upload, expired signed URL, and interrupted upload.
- [ ] Verify finalize rejects missing object, wrong size, and wrong content type.
- [ ] Verify users cannot finalize or download another user's asset.
- [ ] Verify private object download links expire and the bucket is not public.
- [ ] Add scheduled cleanup for stale pending uploads after production storage policy is chosen.

## 4. Video provider and queue
- [ ] Select a provider only after checking commercial terms, supported countries, model rights, Arabic speech/lip-sync support, output rights, data retention, and actual per-second costs.
- [ ] Implement provider adapter, signed callback/webhook verification, retry policy, timeouts, and durable queue.
- [ ] Version and test a provider rate card; reject jobs when pricing is unknown.
- [ ] Reserve credits atomically before provider submission; capture actual usage or refund unused credits on every terminal state.
- [ ] Test duplicate callbacks, out-of-order callbacks, provider failure, timeout, cancellation, and orphaned provider jobs.
- [ ] Keep generation disabled until all preceding tests pass.

## 5. Payments and legal readiness
- [ ] Select a supported payment provider for the business jurisdiction and bank settlement destination.
- [ ] Implement verified webhooks, replay protection, reconciliation, refunds, chargeback handling, and immutable payment ledger.
- [ ] Never treat internal credits as cash or allow withdrawal unless a regulated payout product is separately implemented and approved.
- [ ] Publish pricing, terms, privacy policy, refund policy, contact details, and data deletion procedure.
- [ ] Complete security review and any required tax/business compliance before accepting money.

## 6. Production release
- [ ] Run accessibility, mobile, browser, load, dependency, and security tests.
- [ ] Configure monitoring, error reporting, backups, restore drill, and incident response.
- [ ] Verify health endpoint and all critical flows on a private preview deployment.
- [ ] Obtain explicit owner approval before production deployment, merging to main, enabling payments, or incurring paid provider usage.

## Current repository state
The development branch contains frontend and backend scaffolding. No live Supabase project, PostgreSQL credentials, video provider, payment provider, or Vercel project is linked in this workflow. Therefore the checkboxes above are not claimed complete.
