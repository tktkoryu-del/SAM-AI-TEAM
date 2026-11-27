# SAM AI VIDEO — UI prototype

A static, responsive, trilingual (Arabic RTL / Turkish / English) front-end prototype for the SAM AI VIDEO product.

## Run locally
Open `index.html` in a modern browser. No build step or package installation is required.

## Included
- Landing page and product positioning
- Prompt composer with character counter
- Local image preview with file type and 8 MB size validation
- Aspect ratio, duration and style controls
- Arabic, Turkish and English UI switching
- Social links sourced from the SAM AI TEAM brand profiles
- Clear UI-only notice: no AI provider, authentication, billing, storage or video rendering is connected

## Automated checks
Run the dependency-free checks with Node.js 22 or newer:

```bash
node --check app.js
node --test tests/smoke.test.mjs
```

GitHub Actions runs these checks on pushes to the prototype branch and pull requests targeting `main`.

## Important
The Generate button intentionally does not call a fake generator. It validates the prompt and explains that a real generation engine still needs to be integrated. Do not advertise this prototype as a live video-generation service.

## Next engineering steps
1. Confirm the application repository and hosting target.
2. Select a real video provider and verify API capabilities, pricing, and commercial terms.
3. Add server-side job orchestration and private object storage.
4. Add authentication, database, usage ledger, and admin authorization.
5. Add payment provider only after legal and payout eligibility checks.
6. Add automated tests and deploy a private preview before production approval.
