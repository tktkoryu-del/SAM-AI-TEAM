import { createInternalNeonAuth } from "@neon/auth";

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;

if (!authUrl) {
  throw new Error("Missing VITE_NEON_AUTH_URL");
}

// createAuthClient exposes only the Better Auth methods. The internal factory
// also exposes the JWT getter required by Neon Data API requests.
const neon = createInternalNeonAuth(authUrl);

export const auth = neon.adapter;
export const getJWTToken = neon.getJWTToken;