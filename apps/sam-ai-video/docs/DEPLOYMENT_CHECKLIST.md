# SAM AI VIDEO — deployment checklist

## Current state
- Static website pages and local draft workspace are committed on `feat/sam-ai-video-mvp`.
- API scaffolding includes Supabase JWT verification, PostgreSQL user provisioning, wallet initialization, profile endpoint, and owner-scoped project endpoints.
- Persistent project migration: run `001_init.sql` followed by `002_user_projects.sql`.
- No production deployment, live database, auth project, video provider, object storage, or payment provider has been verified.

## Required environment variables
- `DATABASE_URL`: server-only PostgreSQL connection string.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_ANON_KEY`: public anon key, only exposed through the public config endpoint.
- `SUPABASE_JWT_ISSUER`: optional explicit issuer; defaults to `SUPABASE_URL/auth/v1`.
- `AUTH_AUDIENCE`: defaults to `authenticated`.
- `DATABASE_SSL`: defaults to TLS verification enabled; set `disable` only for a trusted local database.

## Release gates
1. Provision Supabase and PostgreSQL; run migrations in order.
2. Configure and test email confirmation, password recovery, OAuth redirect URLs, and Google provider credentials.
3. Run typecheck and automated unit/integration tests in CI; confirm the credit ledger service against a disposable PostgreSQL database.
4. Verify project CRUD, ownership boundaries, expired-token behavior, and concurrent requests.
5. Add per-user rate limiting, CSRF/CORS policy, request size limits, and abuse monitoring.
6. Implement private object storage, signed URLs, MIME sniffing, and malware/content checks.
7. Select video provider only after confirming model access, regional availability, output rights, price, queue behavior, and cancellation/refund semantics.
8. Implement durable job queue, idempotent webhooks, credit reservations, and reconciliation.
9. Select payment provider; verify business eligibility, settlement country, fees, chargebacks, tax obligations, and webhook signatures.
10. Configure error reporting, logs without secrets, backups, retention/deletion workflows, and incident response.
11. Deploy to a staging environment and complete browser/mobile smoke tests.
12. Obtain explicit owner approval before production publication, paid services, or charging users.

## Safety
Do not place service-role keys, database passwords, provider secrets, or payment secrets in browser code or committed files. The health endpoint reports configuration presence only; it does not prove connectivity.
