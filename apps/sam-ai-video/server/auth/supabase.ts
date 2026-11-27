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
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      throw new Error("INVALID_IDENTITY_CLAIMS");
    }
    return {
      subject: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
    };
  },
};
