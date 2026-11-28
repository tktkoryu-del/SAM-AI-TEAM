# Storage and Asset Security Review

Reviewed against the merged SAM AI VIDEO source and migrations on 2026-11-28.

## Current storage architecture

- Generated Google MP4 output is decoded by the server and inserted into PostgreSQL `assets.content_bytes` (`bytea`).
- Asset metadata, ownership, visibility, MIME type, byte size, SHA-256 digest, and upload state are stored in the same `assets` row.
- Migration `009_database_asset_storage.sql` adds `content_bytes`, `upload_status`, makes `storage_key` nullable, and adds the per-user creation index.
- Migration `010_video_asset_size.sql` raises the asset byte-size ceiling to 100 MiB.
- The upload endpoint accepts JPEG, PNG, and WebP images up to 8 MiB. The generated-video path accepts MP4 output up to 100 MiB.

## Access-control review

- Upload requires an authenticated active user and writes `visibility='private'`, `upload_status='ready'`, and the authenticated `user_id`.
- Download requires authentication and filters by both asset ID and authenticated `user_id`, plus `visibility='private'` and `upload_status='ready'`.
- Missing or foreign-owned assets return the same `asset_not_found` response.
- Download responses use `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, content length, and a SHA-256 ETag.
- Google generation finalization locks the generation row with `FOR UPDATE` before inserting an asset, preventing duplicate asset creation from concurrent polling requests.

## Hardening completed

- Image upload now rejects non-canonical Base64 encodings instead of accepting Node.js Buffer's permissive decoder behavior.
- API contract tests cover invalid and valid upload behavior, private asset insertion, foreign-user download denial, safe MP4 response headers, and Google MP4 finalization.
- The current automated suite passes with 70 tests across 11 files.
- The Vercel Node type-only package was removed from development dependencies because its dependency tree carried nine development-only audit findings. The API uses a small local compile-time declaration for the subset of request/response fields this codebase uses. No Vercel runtime code is bundled by that declaration.
- Latest CI reports zero vulnerabilities for the full installed dependency tree and zero for production dependencies.

## Operational constraints and follow-up

- This design stores video bytes in PostgreSQL, not S3, GCS, or another object store. Large videos therefore increase database size, backup volume, restore time, and database I/O.
- Keep the 100 MiB application limit aligned with PostgreSQL, database-provider, proxy, and serverless request/response limits.
- Before production video generation is enabled, verify the deployed database has migrations 001–010 applied in order and has sufficient disk, backup, and retention capacity. This repository review did not connect to or modify a live database.
- A future object-storage migration should use private buckets, short-lived signed downloads or an authenticated proxy, per-user object prefixes, checksum verification, lifecycle cleanup, and a DB transaction/outbox strategy for upload finalization.
- No live PostgreSQL integration test was run: the new API tests mock the database boundary. A staging database test remains a release gate.
- Google video generation remains disabled unless the explicit enable and billing-approval flags are both true. No provider call, billing action, Render change, deployment, or migration execution was performed during this review.
