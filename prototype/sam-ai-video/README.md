# SAM AI VIDEO — UI and local backend prototype

A static, responsive, trilingual (Arabic RTL / Turkish / English) front-end prototype plus a dependency-free local mock API.

## Run the local studio + mock API
Requires Node.js 22 or newer. No build step or package installation is required:

```bash
cd backend
npm test
npm start
```

Open `http://127.0.0.1:8787`. The local server serves the studio HTML/CSS/JS and the preview API from one origin, avoiding a separate static-server/CORS setup. It listens only on `127.0.0.1:8787` by default.

The Generate button submits to the local mock API and displays the returned preview job ID. It does not call a video provider, upload the selected local image, create a real video, or charge credits. Opening `index.html` directly with `file://` will not connect to the API; use the local URL above.

### Local endpoints
- `GET /api/v1/health` — reports `mode: local-mock` and `generationEnabled: false`.
- `POST /api/v1/generations` — accepts JSON only, validates prompt/settings, and creates an in-memory preview job. Requires an `Idempotency-Key` header; concurrent duplicate requests converge on one canonical job in the local adapter.
- `GET /api/v1/generations/{jobId}` — reads a mock job while the local process remains running.

Example request:

```bash
curl -X POST http://127.0.0.1:8787/api/v1/generations \
  -H 'content-type: application/json' \
  -H 'Idempotency-Key: local-demo-0001' \
  -d '{"prompt":"A cinematic sunrise over the sea","aspectRatio":"16:9","durationSeconds":5,"style":"cinematic"}'
```

### Backend extension points (new)
- The API accepts an injected generation repository implementing `findByIdempotencyKey(key)`, atomic `create(job, key, requestHash)`, and `getById(id)`. The production adapter must enforce the owner-scoped idempotency key with a database unique constraint and handle unique-conflict races inside a transaction.
- The included memory repository is still process-local and loses data on restart. It is only a test/demo adapter.
- A trusted authentication adapter can be injected with `createBearerAuthenticator(verifyAccessToken)`. The verifier must validate signature, issuer, audience, expiry, and allowed algorithms using the identity provider's official server-side SDK or a vetted JWT library.
- When an authenticator is configured, API routes fail closed without a valid bearer token and job reads are scoped to the authenticated user. User identity is never accepted from request JSON or arbitrary identity headers.
- No real identity provider, PostgreSQL driver/adapter, database connection, or OAuth login is configured in this repository yet.

**Important:** this is a local engineering scaffold only. It has no authentication, database, persistent queue, storage, provider integration, wallet, or payment processing. It does not upload files or generate a video. Never expose it publicly or use it as a production API.

## Included UI features
- Landing page and product positioning
- Prompt composer with character counter
- Local image preview with file type and 8 MB size validation
- Aspect ratio, duration and style controls
- Arabic, Turkish and English UI switching
- Social links sourced from the SAM AI TEAM brand profiles
- Clear UI-only notice: no AI provider, authentication, billing, storage or video rendering is connected

## Automated checks
Run the checks with Node.js 22 or newer:

```bash
node --check app.js
node --test tests/smoke.test.mjs
cd backend && npm test
```

GitHub Actions runs client syntax, UI smoke tests, backend syntax and backend API tests on pushes to the prototype branch and pull requests targeting `main`.

## Production integration gates
1. Configure an application host and private deployment target.
2. Select identity, database, queue, and private object storage services.
3. Select a real video provider and verify its current API capabilities, pricing, data terms and commercial rights.
4. Add server-side authentication, authorization, quotas and persistent idempotent jobs.
5. Add wallet ledger and payment processing only after legal and payout eligibility checks.
6. Run security, integration and end-to-end tests, then a private preview.
7. Obtain explicit owner approval before production deployment or payment activation.
