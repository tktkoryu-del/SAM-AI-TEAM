# SAM AI VIDEO — Backend implementation blueprint

**Status:** Engineering plan; not deployed.  
**Branch:** `sam-ai-video-foundation`  
**Purpose:** Turn the current static prototype into a secure, testable service without binding the product to an unverified provider API.

## 1. Target architecture

- **Web application:** public landing page and authenticated studio; server-rendered pages where useful for SEO.
- **Application API:** session validation, authorization, project and asset ownership, generation orchestration, wallet ledger, admin operations.
- **Relational database:** users, sessions/identity mappings, projects, assets, generation jobs, wallet accounts, immutable ledger entries, subscriptions, payment events, audit events.
- **Private object storage:** original uploads and generated outputs; no public bucket; short-lived signed URLs only.
- **Background worker:** validates assets, submits provider jobs, polls/captures status, validates outputs, settles or releases reservations.
- **Provider adapter:** isolated interface; concrete implementation remains disabled until an account project, live schema, pricing, and commercial terms are verified.
- **Observability:** structured request IDs, job transition logs, redacted errors, operational alerts; never log secrets or raw payment credentials.

## 2. Data model requirements

The existing SQL draft is the starting point, not proof of a deployed database. Before migration approval, ensure these invariants:

1. Every tenant-owned row has an owner or project scope and matching database indexes.
2. Wallet balance is derived from an append-only ledger; do not permit arbitrary client-side balance writes.
3. Generation jobs have unique idempotency keys per user and a unique provider job reference where available.
4. Payment webhook event IDs are unique and processed once.
5. Admin actions, manual adjustments, refunds, and moderation actions are audited with actor, reason, timestamp, and correlation ID.
6. Asset metadata includes detected MIME type, byte size, checksum, scan status, storage key, and retention/deletion state.
7. Secrets, signed URLs, and payment credentials are never stored in ordinary application logs.

## 3. Required server-side request flow

### Upload
1. Authenticate and resolve user identity from the session.
2. Enforce file size, quota, allowed extension and declared MIME type.
3. Issue a short-lived signed upload URL for a private object key.
4. On completion, inspect actual file signature, decode safely, enforce pixel limits, scan where supported, and mark the asset usable only after validation.
5. Reject mismatched or expired upload completion requests.

### Generation
1. Authenticate; verify project and asset ownership.
2. Validate prompt length and settings against the provider capability snapshot.
3. Calculate the current estimate on the server and show it to the user before any chargeable submission.
4. In one transaction, check quota/balance, reserve credits once, and create an idempotent job.
5. Worker submits only through an enabled provider adapter; persist provider request ID and state transitions.
6. Validate output type, size, duration, and storage destination before marking success.
7. Settle actual cost or release the reservation once; expose only safe status and a short-lived download URL.

### Payments
1. Create checkout sessions server-side using the provider's verified current API.
2. Treat signed webhooks—not browser redirects—as payment authority.
3. Verify signature, timestamp/replay protections, currency, amount, merchant account, and event uniqueness.
4. Credit the ledger only after a verified successful payment event.
5. Reconcile refunds, disputes, chargebacks, and subscription changes through idempotent ledger events.
6. Do not enable checkout until legal entity, country eligibility, payout destination, fees, tax obligations, and provider terms are confirmed.

## 4. Security and abuse controls

- Secure, httpOnly, sameSite cookies; CSRF protection for cookie-authenticated mutations.
- Rate limits by account, IP, endpoint, and provider spend; progressive abuse controls.
- Server-side role checks on every admin route; MFA required for privileged operations.
- Strict CORS allowlist, security headers, input validation, output encoding, and safe error envelopes.
- Upload limits, MIME sniffing, image decoding limits, malware scanning where available, and private storage.
- Secret manager for provider/payment keys; no secrets in source, browser bundles, build logs, or GitHub Actions output.
- Data minimization, retention/deletion workflow, export path, and incident response plan.
- Provider cost ceiling and global kill switch; generation disabled by default until explicitly configured.

## 5. Test and release gates

### Unit tests
- Prompt and settings validation.
- Provider capability validation and adapter normalization.
- Credit reservation, settlement, release, and duplicate-event handling.
- Ownership checks and admin authorization.
- Upload MIME/signature/size/pixel-limit validation.

### Integration tests
- Database transaction rollback on insufficient balance.
- Duplicate idempotency key does not create a second job or reserve twice.
- Duplicate payment webhook does not credit twice.
- Forged or stale webhook signature is rejected.
- User A cannot read, download, mutate, or cancel User B's resources.
- Worker retry and terminal failure release reservations exactly once.
- Provider timeout and malformed result do not mark a job successful.

### End-to-end and operational tests
- Signup/login, email verification, password recovery, and Google OAuth callback.
- Upload -> validate -> create job -> status -> result download using a provider sandbox or mocked adapter.
- Admin overview and audit trail with non-admin denial tests.
- Keyboard navigation, mobile layouts, RTL Arabic, Turkish and English localization.
- Load tests for queue backpressure, rate limits, and spend ceiling.
- Backup/restore and data deletion verification.

### Release gates
- No production secrets in repository or client bundle.
- Dependency and static security scans pass.
- Migrations tested against a disposable database and rollback plan documented.
- All critical authorization, ledger, webhook, and upload tests pass.
- Provider and payment integrations have verified current schemas and commercial eligibility.
- Private preview passes QA before any public release.
- Production deployment and payment activation require explicit owner approval.

## 6. Current blockers (verified 2026-11-27)

- Connected Vercel workspace returned no projects.
- Connected Runway Dev account returned zero owned Public API projects.
- No deployed database, identity provider, queue, object storage, or payment gateway has been verified for this project.
- Therefore, no production backend, real generation, authentication, checkout, or public hosting is claimed.

## 7. Next execution order

1. Confirm/create a hosting project only after explicit approval for any external resource creation.
2. Select the database, identity, queue, and private storage services based on free-tier limits, region, data terms, and expected workload.
3. Prepare migrations and API implementation with local/mock integration tests.
4. Verify provider project, model catalog, API schema, current cost and commercial rights; keep adapter disabled until approved.
5. Verify payment/payout eligibility for the operator's legal country and business status.
6. Run private preview QA; request approval before production deployment or payment activation.


## 8. Generation orchestration reference implementation — 2026-11-27
The backend prototype now includes a process-local `createMemoryGenerationWorkflow()` reference service:
- `create`: validates owner, prompt, estimate, and idempotency; reserves credits before creating a queued job.
- `markProcessing`: permits only queued -> processing.
- `succeed`: settles measured usage and refunds unused reserved credits.
- `fail`: releases the reservation on terminal failure.
- `get`: enforces owner-scoped reads.
- Duplicate create/finalization calls replay their original result; changed payloads conflict, and terminal jobs cannot be finalized again.

This is not yet wired to the HTTP API or a real provider. The in-memory workflow cannot guarantee crash consistency or cross-process atomicity. Production implementation must persist job creation, reservation ledger entries, state transitions, and finalization in one PostgreSQL transaction (or a transactional outbox/worker pattern), and must reconcile provider callbacks idempotently.
