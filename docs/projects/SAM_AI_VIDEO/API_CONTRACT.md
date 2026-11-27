# SAM AI VIDEO — API contract draft

**Status:** Design contract only. No backend endpoints are deployed.

## Conventions
- Base path: `/api/v1`
- JSON request/response unless an upload uses a signed object-storage URL.
- Authentication: secure, httpOnly session cookie from the selected identity provider.
- Every resource is scoped to the authenticated user on the server. Client-supplied `userId`, price, wallet balance, provider cost, or role is never trusted.
- Mutating requests accept an `Idempotency-Key` (UUID) and persist its result.
- Errors use a stable envelope: `{ "error": { "code": "...", "message": "...", "requestId": "..." } }`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/me` | Current user profile and effective role |
| GET | `/projects` | List the current user's projects |
| POST | `/projects` | Create a project |
| GET | `/projects/{projectId}` | Read one owned project |
| DELETE | `/projects/{projectId}` | Request deletion under retention policy |
| POST | `/uploads/presign` | Request a short-lived upload URL after quota checks |
| POST | `/assets/complete` | Confirm upload and enqueue server-side file validation |
| POST | `/generations` | Create a generation job after eligibility and quota checks |
| GET | `/generations/{jobId}` | Read job state and safe progress metadata |
| POST | `/generations/{jobId}/cancel` | Cancel if the provider supports cancellation |
| GET | `/wallet` | Read available balance and ledger summary |
| GET | `/wallet/entries` | Read paginated credit ledger entries |
| GET | `/admin/overview` | Admin-only operational and cost summary |
| GET | `/admin/jobs` | Admin-only filtered job queue |
| POST | `/webhooks/payments/{provider}` | Verify and process provider-signed payment events |

## Generation request

```json
{
  "projectId": "uuid",
  "prompt": "A cinematic scene at sunset...",
  "sourceAssetId": "uuid-or-null",
  "mode": "text_to_video",
  "settings": {
    "aspectRatio": "16:9",
    "durationSeconds": 5,
    "style": "cinematic"
  }
}
```

The server must validate every setting against the selected provider's current capabilities. Unsupported duration, aspect ratio, or image input is rejected before reserving credits.

## Job lifecycle

```text
queued -> validating -> reserved -> submitted -> processing -> succeeded
                                                   |             |
                                                   v             v
                                                 failed       expired
```

- Provider callbacks are verified; polling is a fallback where supported.
- Every state transition is persisted with timestamps and provider request ID.
- A repeated idempotency key returns the original job and does not reserve credits again.
- A failed/cancelled job follows the documented reservation release policy.
- Final output is copied to private storage only after validation; the client receives a short-lived signed download URL.

## Credit transaction rules
1. Calculate a server-side estimate from a versioned price table.
2. Require explicit user confirmation if the estimated charge is non-zero.
3. In one database transaction, lock the wallet row, verify sufficient balance, write a unique reservation ledger entry, and create the job.
4. Settle against measured provider usage after completion; record any difference as a separate ledger entry.
5. Release the reservation exactly once on terminal failure.
6. Enforce unique constraints on idempotency key, provider event ID, and reservation/settlement reference.
7. A reservation moves through exactly one terminal transition: `reserved -> settled` or `reserved -> released`; never both.
8. Settlement records measured actual usage and refunds the unused reserved amount. Actual cost may be zero but may not exceed the reservation; any overrun must fail closed and enter an audited reconciliation path rather than silently creating a negative balance.
9. Retries use a distinct idempotency key per transition and replay the original result; a key reused with different parameters is a conflict.
10. The process-local reservation adapter in the prototype is a behavioral reference only. Production must enforce these invariants with a single database transaction, wallet row lock, unique ledger references, and rollback on every failed transition.

## Admin boundaries
- Admin endpoints require server-verified admin role and MFA policy.
- Balance adjustments require a reason, actor ID, audit record, and immutable ledger entry.
- Admin UI must not expose provider secrets or raw payment credentials.

## Provider adapter interface (conceptual)
A provider adapter should expose:
- `capabilities()`: supported modes, ratios, durations, input formats, output formats.
- `estimate(input)`: estimated cost and estimation version.
- `submit(input, idempotencyKey)`: provider job ID.
- `getStatus(providerJobId)`: normalized state and safe progress.
- `cancel(providerJobId)`: cancellation result when supported.
- `fetchResult(providerJobId)`: validated output metadata and source URL.

No provider is selected by this document. API details, prices, commercial rights, data handling, regional availability, and rate limits must be verified before implementation.
