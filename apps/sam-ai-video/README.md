# SAM AI VIDEO — MVP interface

This is the first public-facing UI prototype for SAM AI VIDEO, built as a static, dependency-free front end.

## Included
- Responsive landing page and studio preview
- Arabic, Turkish, and English interface switching
- Prompt character counter
- Local image preview with type and 8 MB size checks
- Clear demo-only generation state (no fake video output)
- Social links from the connected SAM brand accounts

## Not implemented yet
- Real text-to-video or image-to-video generation
- Authentication and user accounts
- Credit ledger, subscriptions, payments, refunds, and payouts
- Persistent storage, moderation, abuse controls, and admin dashboard
- MP4 rendering/export, Arabic voice, lip-sync, and character animation

## Run locally
Open `index.html` in a browser. No build step is required.

## Deployment
Deploy this directory as a static site (Vercel root directory: `apps/sam-ai-video`). Do not add provider API keys to browser code or this public repository. Backend integration must use server-side secrets and enforce per-user quotas.
