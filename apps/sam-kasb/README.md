# SAM KASB — independent app

This application lives in its own folder and Git branch. It is not SAM CHAT or SAM GOLD.

## Stack
- React + Vite
- Neon Managed Auth
- Neon Data API + PostgreSQL Row-Level Security
- Vercel deployment

## Environment
Copy `.env.example` to `.env.local` for local development. The Auth URL and Data API URL are public endpoint URLs; no database password is stored in the browser.

## Security notes
- Data API grants access to the authenticated database role only.
- Existing RLS policies remain the authority for user-scoped data.
- User balances are read-only from the client. Wallet credits and withdrawals are not implemented.
- Task providers and reward payout integrations remain disabled until their credentials and validation are configured.
- Do not create fake task listings, points, or cash balances.

## Run
```bash
npm install
npm run dev
npm run build
```
