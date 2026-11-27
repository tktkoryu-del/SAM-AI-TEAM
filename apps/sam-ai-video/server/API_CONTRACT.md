# API contracts — implementation gate

These contracts describe the backend boundary. Some routes are implemented in the development branch; they are not live until the project is configured and deployed.

## Identity
- Provider-neutral token verification is defined in `auth/contracts.ts`.
- A production adapter must validate signature, issuer, audience, expiry, and allowed algorithms using the identity provider's official SDK.
- User records must be resolved by the verified token subject, never by an email or user ID supplied in request JSON.
- Admin authorization is server-side and deny-by-default.

## Planned routes
| Method | Route | Access | Behavior |
|---|---|---|---|
| GET | /api/me | authenticated | Return the caller's profile and wallet snapshot |
| GET | /api/wallet/ledger | authenticated | Return only the caller's ledger entries |
| POST | /api/generations/estimate | authenticated | Validate estimate request; remains disabled until a verified rate card exists |
| POST | /api/generations | authenticated | Reserve credits and enqueue a job atomically |
| GET | /api/generations/:id | owner/admin | Return job state; enforce ownership |
| POST | /api/webhooks/video/:provider | provider signature | Verify signature and process idempotently |
| POST | /api/webhooks/payments/:provider | provider signature | Verify signature and process idempotently |
| GET | /api/admin/overview | admin | Aggregate operational and financial metrics |
| POST | /api/assets/upload-url | authenticated | Create a private signed image upload URL |
| POST | /api/assets/finalize | owner | Verify object metadata and mark an uploaded asset ready |
| GET | /api/assets | authenticated | List only the caller's ready assets |
| POST | /api/assets/download-url | owner | Create a five-minute private download URL for a ready asset |
| POST | /api/admin/credits/grant | admin | Audited, idempotent internal credit grant |

## Wallet invariants
1. Credits are integer units; currency is integer minor units.
2. Reserve, ledger insert, and job insert must commit in one database transaction.
3. A unique idempotency key prevents duplicate grants, captures, refunds, and webhook processing.
4. Failed jobs refund the reserved amount exactly once.
5. Browser-supplied prices, roles, balances, and provider task IDs are never authoritative.
6. Use row locks or conditional updates to prevent concurrent overspending.

## Release blockers
- Configure Supabase Auth, verify the production JWT signing algorithm/issuer, and test the Auth user lookup against a live project.
- Provision a PostgreSQL database and run reviewed migrations.
- Implement persistence/repository transactions and integration tests.
- Configure private object storage and signed upload/download URLs.
- Select a video provider and verify its model capabilities, rates, and budget.
- Select an eligible payment provider and verify webhook signatures.
- Add rate limits, abuse controls, retention policy, and operational alerts.

Code-level Supabase JWT verification and PostgreSQL-backed owner/admin authorization are implemented, but no live authentication project or database is configured in this repository workflow. No payment provider or video provider is active.
