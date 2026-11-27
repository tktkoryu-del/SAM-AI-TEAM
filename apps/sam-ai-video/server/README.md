# SAM AI VIDEO backend scaffold

This folder's API and database files are a guarded scaffold, not a production backend.

## Included
- `api/health.ts`: reports API status and whether a database URL exists; it does not test database connectivity.
- `api/generations/estimate.ts`: validates a narrow request shape and refuses to return invented prices. It remains unavailable until a verified server-side provider rate card and adapter exist.
- PostgreSQL migrations: `001_init.sql` (core schema), `002_user_projects.sql`, `003_project_settings.sql`, `004_transactional_credits.sql` (idempotency and reserved-credit ledger deltas).
- `.env.example`: names of server-only configuration variables; no secrets are included.

## Local type check
From `apps/sam-ai-video`:
1. Install dependencies with `npm install`.
2. Run `npm run typecheck`.

## Important limitations
- Supabase JWT verification and owner-scoped authorization middleware are implemented in code, but require live Supabase and database configuration plus integration testing before production.
- No provider is configured; no generation request can be submitted.
- No payment provider is configured; no checkout or webhook can accept money.
- Transactional credit reservation/capture/refund primitives exist in `server/billing/service.ts`; they are not exposed as a public endpoint and must be integration-tested before enabling generation.
- The health endpoint checks variable presence only, not database reachability.
- Review the SQL migration and back it up before applying it to any real database.
- Never commit actual environment secrets.
