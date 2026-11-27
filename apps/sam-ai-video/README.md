# SAM AI VIDEO

A responsive Arabic-first creative video platform interface and guarded backend scaffold for SAM AI TEAM.

## Pages
- `index.html`: landing page and studio preview
- `tools.html`: AI tool catalogue and integration states
- `projects.html`: project workspace status
- `gallery.html`: showcase status
- `login.html`: account integration status (no credential collection)
- `dashboard.html`: user dashboard status
- `plans.html`: plan and billing status
- `support.html`: support information
- `about.html`: project information
- `workspace.js` / `workspace.css`: local draft saving, listing, editing, and deletion

All portal pages share `portal.css` and `portal.js`. Navigation is linked from the landing page. Arabic, Turkish, and English language switching is available on the landing page; portal copy is currently Arabic.

## Backend scaffold
- `api/health.ts`: checks PostgreSQL connectivity and reports configured service readiness without exposing secrets.
- `api/generations/estimate.ts`: authenticated request validation; refuses to invent pricing. Provider integration is not enabled.
- Database migrations `001`–`006`: core schema, user projects, duration options, project settings, transactional credit ledger, and asset upload states. Review and apply in order to a dedicated database.
- `server/auth/contracts.ts` and `server/auth/supabase.ts`: Supabase JWT signature/issuer/audience verification plus authoritative email-confirmation lookup through Supabase Auth.
- `server/billing/credits.ts`: pure credit mutation validation.
- `server/billing/service.ts`: transactional PostgreSQL generation credit reservation, capture, and refund with wallet row locks and idempotency.
- `server/API_CONTRACT.md`: authenticated API surface and release blockers.

## Run locally
Open `index.html` in a modern browser. No build step is required for the static UI.

To type-check the API scaffold, install dependencies and run:
```sh
npm install
npm run typecheck
```

## Persistent API backend scaffold
- `api/me.ts`: authenticated profile and wallet snapshot.
- `api/projects/index.ts`: authenticated project listing and creation.
- `api/projects/[id].ts`: owner-scoped project update and deletion.
- `api/config.ts`: exposes only the public Supabase URL and anon key needed by the browser client.
- `api/wallet/ledger.ts`: authenticated read-only recent credit ledger.
- `api/assets/upload-url.ts`, `api/assets/finalize.ts`, and `api/assets/download-url.ts`: owner-scoped signed upload, server-side metadata verification, and short-lived private download URLs for Supabase Storage (8 MB image limit).
- `api/assets/index.ts`: owner-scoped listing of finalized assets only.
- `api/generations/index.ts` and `api/generations/[id].ts`: owner-scoped job history/status; creation remains fail-closed until provider, pricing, durable queue, and integration tests are verified.
- `api/admin/overview.ts`: database-backed admin metrics, restricted to the server-resolved admin role.
- `api/admin/credits/grant.ts`: audited, idempotent admin-only credit grants.
- `docs/ADMIN_BOOTSTRAP.md`: secure manual first-admin provisioning procedure.
- `tests/auth-contracts.test.ts`: bearer-token and role authorization unit tests.
- `.github/workflows/sam-ai-video-checks.yml`: CI typecheck and unit-test workflow.
- Project records retain aspect ratio, duration, quality preset, and feature toggles.

- `server/db.ts`: PostgreSQL pool and safe user provisioning with wallet initialization.\n- Apply migrations in order: `database/migrations/001_init.sql`, `002_user_projects.sql`, `003_duration_options.sql`, `004_project_settings.sql`, `005_transactional_credits.sql`, then `006_asset_upload_state.sql`.
- Required server variables: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `OBJECT_STORAGE_BUCKET`, and optionally `SUPABASE_JWT_ISSUER`, `AUTH_AUDIENCE`, `DATABASE_SSL`.
- API routes fail closed when auth is missing and return unavailable when the database is not configured.

## Local draft workspace
The studio can save prompt drafts in browser localStorage. The projects page lists, edits, and deletes these drafts; the dashboard displays the local draft count. This is device/browser-local only, not account storage or cloud sync. Uploaded image bytes are not saved.

Manual browser test checklist: see `workspace-tests.md`.

## Verified limitations
- The interface is a prototype; no real text-to-video, image-to-video, Arabic TTS, lip-sync, subtitle rendering, music mixing, or MP4 export is connected.
- Authentication, account provisioning, persistent projects, private uploads, and admin authorization have code paths but require configured Supabase/PostgreSQL services and live integration tests. Upload completion now uses a server-side storage metadata check; no live storage integration test has been run.
- Payments, subscriptions, checkout, and payouts are not enabled. Transactional credit service primitives are present but are not exposed to clients and have not been integration-tested.
- Social URLs already present on the landing page are retained as existing project configuration; other portal pages do not invent new social destinations.
- No live browser/device QA or deployed preview has been performed in this repository workflow.

## Security and release
Keep all provider keys server-side. Configure an identity provider, database, private object storage, provider adapter, and verified payment integration before enabling real user data or generation. Do not deploy publicly until security and integration tests pass.
