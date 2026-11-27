# SAM AI VIDEO — Integration readiness

**Checked:** 2026-11-27  
**Branch:** `sam-ai-video-foundation`

## Verified environment state
- The GitHub repository and prototype branch are accessible.
- The static UI and dependency-free smoke checks are committed.
- The connected Runway Dev account identity check succeeded.
- The connected Runway Dev account currently returns **zero owned Public API projects**.
- No Vercel project was returned by the connected Vercel workspace inspection performed for this project.

## Consequence
A real Runway model cannot be selected or validated for this application until a Public API project is available. Model IDs, endpoint schemas, available durations/aspect ratios, and current credit rates must be read from that specific project's live model catalog; they must not be guessed from public marketing pages.

## Safe work completed without billing
- No project was created in Runway.
- No API key was requested, copied, or stored in the repository.
- No generation task was submitted and no credits were consumed.
- The browser prototype does not upload source images to a third party.
- The app's login and generation controls explicitly disclose that they are preview-only.

## Required integration gate
1. A Runway Public API project must be available to the connected account.
2. The project owner must configure `RUNWAYML_API_SECRET` only in a server-side secret manager (never in browser code or Git).
3. Inspect that project's live model catalog and current endpoint schema.
4. Implement a server-side provider adapter using the official SDK and validated request fields.
5. Check the project's credit balance immediately before any approved billable verification.
6. Run one end-to-end generation only after explicit approval for the potentially billable call.

## Hosting gate
A deployable application project and a hosting target must be configured. No public deployment has been created by this work.

## Database design progress
- Added `database/002_job_audit_and_usage.sql` as a reviewed design migration for append-only generation job events and deduplicated provider usage observations.
- Added the composite `generation_jobs(id, user_id)` unique key required to enforce user/job ownership in the event table.
- These SQL files remain design artifacts; no database instance was provisioned and no migration was applied.
