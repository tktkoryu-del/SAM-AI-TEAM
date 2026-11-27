# SAM AI VIDEO backend scaffold

This folder's API and database files are a guarded scaffold, not a production backend.

## Included
- `api/health.ts`: executes `SELECT 1` when PostgreSQL is configured and reports readiness flags without exposing secrets.
- `api/generations/estimate.ts`: validates a narrow request shape and refuses to return invented prices. It remains unavailable until a verified server-side provider rate card and adapter exist.
- PostgreSQL migrations, applied in order: `001_init.sql` (core schema), `002_user_projects.sql`, `003_duration_options.sql`, `004_project_settings.sql`, `005_transactional_credits.sql`, and `006_asset_upload_state.sql`.
- `.env.example`: names of server-only configuration variables; no secrets are included.

## Local type check
From `apps/sam-ai-video`:
1. Install dependencies with `npm install`.
2. Run `npm run typecheck`.

## Important limitations
- Supabase JWT verification uses asymmetric ES256/RS256 JWKS keys and an authoritative Auth user lookup with a 5-second timeout. Configure asymmetric signing keys; legacy HS256 projects are not accepted by this verifier. Live Supabase and database integration tests are still required.
- No provider is configured; no generation request can be submitted.
- No payment provider is configured; no checkout or webhook can accept money.
- Transactional credit reservation/capture/refund primitives exist in `server/billing/service.ts`; they are not exposed as a public endpoint and must be integration-tested before enabling generation.
- The health endpoint checks database reachability, but does not test live authentication, storage, provider, or payment operations.
- Review the SQL migration and back it up before applying it to any real database.
- Never commit actual environment secrets.
