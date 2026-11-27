import { createRemoteJWKSet, jwtVerify } from "jose";
import type { TokenVerifier, VerifiedIdentity } from "./contracts";

let cachedUrl = "";
let cachedKeys: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks() {
  const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
  if (!base) throw new Error("SUPABASE_URL_NOT_CONFIGURED");
  const url = base + "/auth/v1/.well-known/jwks.json";
  if (url !== cachedUrl) {
    cachedUrl = url;
    cachedKeys = createRemoteJWKSet(new URL(url));
  }
  return cachedKeys!;
}

export const supabaseTokenVerifier: TokenVerifier = {
  async verifyAccessToken(token: string, expectedAudience: string): Promise<VerifiedIdentity> {
    const issuer = process.env.SUPABASE_JWT_ISSUER ||
      (process.env.SUPABASE_URL?.replace(/\/$/, "") + "/auth/v1");
    if (!process.env.SUPABASE_URL || !issuer) throw new Error("AUTH_NOT_CONFIGURED");
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer,
      audience: expectedAudience,
      algorithms: ["ES256", "RS256"],
    });
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" ||
        typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000)) {
      throw new Error("INVALID_IDENTITY_CLAIMS");
    }
    // email_verified is not a standard Supabase access-token claim.
    // Ask Supabase Auth for the authoritative user record instead of trusting user_metadata.
    const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const anonKey = process.env.SUPABASE_ANON_KEY;
    if (!base || !anonKey) throw new Error("AUTH_NOT_CONFIGURED");
    const response = await fetch(base + "/auth/v1/user", {
      headers: { apikey: anonKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error("AUTH_USER_LOOKUP_FAILED");
    const authUser = await response.json() as {
      id?: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null;
    };
    if (authUser.id !== payload.sub || typeof authUser.email !== "string" ||
        authUser.email.toLowerCase() !== payload.email.toLowerCase()) {
      throw new Error("AUTH_IDENTITY_MISMATCH");
    }
    return {
      subject: payload.sub,
      email: authUser.email,
      emailVerified: Boolean(authUser.email_confirmed_at || authUser.confirmed_at),
    };
  },
};
