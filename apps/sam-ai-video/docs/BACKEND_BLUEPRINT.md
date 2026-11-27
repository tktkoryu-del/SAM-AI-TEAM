# SAM AI VIDEO — Backend implementation blueprint

## Status
Planning artifact only. No backend, database, auth provider, payment account, or deployment has been provisioned.

## Proposed runtime
- Public frontend: existing static UI in `apps/sam-ai-video`.
- API: server-side TypeScript service (Vercel Functions or equivalent).
- Database: PostgreSQL with migrations.
- Object storage: private bucket for source images and generated MP4 files; signed, expiring URLs only.
- Queue: durable job queue for long-running generation tasks.
- Provider adapter: server-only interface so models can be switched without changing the client.

## Core entities
- `users`: id, email, auth_provider, role, created_at, status.
- `wallets`: user_id, available_credits, reserved_credits, updated_at.
- `credit_ledger`: id, user_id, job_id, type (grant/reserve/capture/refund/adjustment), amount, idempotency_key, created_at.
- `generation_jobs`: id, user_id, provider, model, prompt, input_asset_id, status, estimated_cost, actual_cost, provider_task_id, output_asset_id, failure_code, created_at, completed_at.
- `assets`: id, user_id, storage_key, mime_type, bytes, checksum, visibility, created_at.
- `plans`: id, name, credits, price_minor, currency, active.
- `subscriptions`: id, user_id, provider, external_subscription_id, status, period_start, period_end.
- `payments`: id, user_id, provider, external_payment_id, amount_minor, currency, status, idempotency_key.
- `audit_events`: actor_id, action, target_type, target_id, metadata, created_at.

## API contract (first release)
- `POST /api/generations/estimate`: validate inputs and return estimated credits/cost without spending.
- `POST /api/generations`: authenticate, moderate, validate quota, reserve credits transactionally, enqueue job, return job id.
- `GET /api/generations/:id`: owner/admin-only status and safe output metadata.
- `POST /api/webhooks/provider/:provider`: verify provider signature, update job idempotently, capture or refund reserved credits.
- `GET /api/me`: user profile and server-derived wallet.
- `GET /api/admin/overview`: admin-only operational and financial aggregates.

## Non-negotiable controls
- Provider secrets only in server environment variables; never in Git or client bundles.
- Enforce auth, ownership checks, upload MIME/size limits, rate limits, prompt moderation, and per-user concurrency.
- Reserve credits in one database transaction with row locking; enforce idempotency for client retries and provider webhooks.
- Do not bill for failed jobs; reconcile provider invoices and ledger daily.
- Set hard global and per-user spend ceilings; free tier disabled for real generation until a funded cost budget is approved.
- Admin role must be granted server-side; never trust a role field from the browser.
- Keep uploads private, scan files, and expire signed download URLs.

## Release gates
1. Confirm a provider account and explicit spending budget.
2. Choose database, storage, auth, and hosting accounts with the owner.
3. Implement migrations, auth, job queue, provider adapter, and ledger.
4. Add integration tests for duplicate requests, webhook replay, insufficient balance, failed jobs, and ownership.
5. Test in a private preview deployment before any public release.
6. Verify actual costs and Arabic voice/lip-sync output before advertising those features.
