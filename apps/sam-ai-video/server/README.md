# SAM AI VIDEO backend scaffold

This folder's API and database files are a guarded scaffold, not a production backend.

## Included
- `api/health.ts`: reports API status and whether a database URL exists; it does not test database connectivity.
- `api/generations/estimate.ts`: validates a narrow request shape and refuses to return invented prices. It remains unavailable until a verified server-side provider rate card and adapter exist.
- `database/migrations/001_init.sql`: initial PostgreSQL schema for users, wallets, jobs, assets, credit ledger, payments, and audit events.
- `.env.example`: names of server-only configuration variables; no secrets are included.

## Local type check
From `apps/sam-ai-video`:
1. Install dependencies with `npm install`.
2. Run `npm run typecheck`.

## Important limitations
- Authentication middleware and authorization are not implemented. Do not expose private job or wallet endpoints yet.
- No provider is configured; no generation request can be submitted.
- No payment provider is configured; no checkout or webhook can accept money.
- No credit mutation endpoint exists. Never update balances directly from a browser.
- The health endpoint checks variable presence only, not database reachability.
- Review the SQL migration and back it up before applying it to any real database.
- Never commit actual environment secrets.
