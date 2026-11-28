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
- `api/generations/estimate.ts`: authenticated request validation; refuses to invent pricing until a verified rate card is configured.
- Database migrations `001`–`011`: core schema, user projects, duration options, project settings, transactional credit ledger, asset upload state, local authentication, database-backed asset storage, and generated-video file size support. Apply in order; startup applies pending migrations automatically.
- `server/auth/contracts.ts` and `server/auth/supabase.ts`: Supabase JWT signature/issuer/audience verification plus authoritative email-confirmation lookup through Supabase Auth.
- `server/billing/credits.ts`: pure credit mutation validation.
- `server/billing/service.ts`: transactional PostgreSQL generation credit reservation, capture, and refund with wallet row locks and idempotency.
- `server/generation/agnes.ts`: server-side Agnes Video 2.5 Flash adapter for asynchronous text-to-video and first-frame keyframe jobs; provider keys stay server-side.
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
- `api/assets/upload-url.ts`, `api/assets/finalize.ts`, and `api/assets/download-url.ts`: owner-scoped signed upload, server-side metadata verification, and private download URLs for Supabase Storage when configured (8 MB image limit); database-backed private storage is the current live fallback.
- `api/assets/index.ts`: owner-scoped listing of finalized assets only.
- `api/generations/index.ts` and `api/generations/[id].ts`: owner-scoped asynchronous generation submission, status polling, and private MP4 persistence when the Agnes key is configured. Provider calls are not made when configuration is absent.
- `api/admin/overview.ts`: database-backed admin metrics, restricted to the server-resolved admin role.
- `api/admin/credits/grant.ts`: audited, idempotent admin-only credit grants.
- `docs/ADMIN_BOOTSTRAP.md`: secure manual first-admin provisioning procedure.
- `tests/auth-contracts.test.ts`: bearer-token and role authorization unit tests.
- `.github/workflows/sam-ai-video-checks.yml`: CI typecheck and unit-test workflow.
- Project records retain aspect ratio, duration, quality preset, and feature toggles.

- `server/db.ts`: PostgreSQL pool and safe user provisioning with wallet initialization.
- Apply migrations in order: `database/migrations/001_init.sql` through `010_video_asset_size.sql` and `011_media_jobs.sql`; the server applies pending migrations on startup.
- Required server variables for the current live configuration: `DATABASE_URL`, `AUTH_MODE=local`, `AUTH_JWT_SECRET` (at least 48 characters), and `OBJECT_STORAGE_MODE=database`. For video generation also set `VIDEO_PROVIDER=agnes` and `AGNES_API_KEY` (server only). Optional provider settings: `AGNES_API_BASE` (defaults to `https://apihub.agnes-ai.com`) and `AGNES_VIDEO_MODEL` (defaults to `agnes-video-2.5-flash`). For Supabase auth/storage, configure the corresponding `SUPABASE_*` variables and private bucket.
- API routes fail closed when auth is missing and return unavailable when the database is not configured.

## Local draft workspace
The studio can save prompt drafts in browser localStorage. The projects page lists, edits, and deletes these drafts; the dashboard displays the local draft count. This is device/browser-local only, not account storage or cloud sync. Uploaded image bytes are not saved.

Manual browser test checklist: see `workspace-tests.md`.

## Verified limitations
- The repository contains the static web interface and an Agnes Video 2.5 Flash adapter for text-to-video and first-frame keyframe generation, asynchronous status polling, and private MP4 storage. Do not infer live deployment readiness from source code. The current Render web service is attached to `feat/sam-ai-video-mvp`, while this work is on `dev/sam-ai-video-staging`; the existing free PostgreSQL resource is in a different Render environment from that web service and is not connected to it. A current live health response and authenticated end-to-end smoke test have not been verified in this workflow. The video provider remains disabled until its server-side configuration and explicit approval gates are satisfied. Arabic TTS, lip-sync, subtitle rendering, music mixing, and timeline editing are not connected.
- PostgreSQL migrations and wallet transaction behavior are tested in CI against an ephemeral PostgreSQL 16 database. This does not establish that the Render service has a persistent database connection. Local authentication and persistent project/asset flows require isolated staging smoke tests before they can be described as verified. Supabase auth/storage remains optional.
- Payments, subscriptions, checkout, and payouts are not enabled. Transactional credit service primitives are present but are not exposed to clients and have not been integration-tested.
- Social URLs already present on the landing page are retained as existing project configuration; other portal pages do not invent new social destinations.
- No live browser/device QA or isolated staging preview has been verified in this repository workflow.

## Security and release
Keep all provider keys server-side. First provision a dedicated non-production Render service and PostgreSQL database in the same Render environment, connect them using Render's private database connection, and verify health plus authenticated smoke tests. Do not attach the development branch to the existing production service. Keep all provider approval flags unset; payments remain disabled. Complete browser/device QA and security review before a wider public launch.


## Additional provider and billing work (2026-11)
- `server/generation/fal.ts`: secure server-side fal queue adapter for MiniMax H3 Max Turbo text-to-video. It validates queue/result URLs, polls asynchronous jobs, downloads MP4 only from allowlisted hosts, and stores output in private asset storage. Set `FAL_KEY` as a Render secret; do not place it in browser code. The account must have active fal credits before live jobs can run. Image-to-video upload is not yet wired to fal storage.
- `plans.html` is now a dedicated responsive plans page. Creator and Studio prices are provisional proposals only; checkout remains disabled until merchant account credentials, subscription endpoints, signed webhooks, refunds/cancellations and end-to-end tests are complete.
- iyzico is the researched Turkey-first recurring-payment candidate. The iyzico merchant account and subscription add-on are not connected. No payment or automatic renewal is enabled.
- Live capability flags distinguish configured providers from features that are not implemented. TTS, lip sync, music generation and subtitle rendering are not yet connected to production APIs.


## Explicit external provider approval gates
Media tasks are persisted in the `media_jobs` table created by migration `011_media_jobs.sql`. External provider credentials alone must never permit paid execution. Before any video job using Agnes or fal, both server-only environment variables `VIDEO_GENERATION_ENABLED=true` and `VIDEO_GENERATION_BILLING_APPROVED=true` are required. Before any fal media job (Arabic TTS, lip sync, music, subtitles), both `FAL_MEDIA_ENABLED=true` and `FAL_MEDIA_BILLING_APPROVED=true` are required. These flags are intentionally not configured by this code change. Google video retains its separate `GOOGLE_VIDEO_ENABLED` and `GOOGLE_VIDEO_BILLING_APPROVED` gate. Health/config responses report approved capability separately from credentials. Do not set these flags until pricing, account ownership, and explicit operator approval are confirmed.
