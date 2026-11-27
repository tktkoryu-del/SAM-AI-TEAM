export type AppRole = "user" | "admin";

export interface VerifiedIdentity {
  subject: string;
  email: string;
  emailVerified: boolean;
}

export interface TokenVerifier {
  allowUnverifiedEmail?: boolean;
  verifyAccessToken(token: string, expectedAudience: string): Promise<VerifiedIdentity>;
}

export interface AuthenticatedUser extends VerifiedIdentity {
  id: string;
  role: AppRole;
  status: "active" | "suspended" | "deleted";
}

export type AuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; status: 401 | 403; code: "missing_token" | "invalid_token" | "email_not_verified" | "account_unavailable" | "admin_required" };

export function readBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(header.trim());
  return match?.[1] ?? null;
}

export async function verifyRequestIdentity(
  authorization: string | undefined,
  verifier: TokenVerifier | undefined,
  audience: string | undefined,
): Promise<{ ok: true; identity: VerifiedIdentity } | { ok: false; status: 401; code: "missing_token" | "invalid_token" | "email_not_verified" }> {
  const token = readBearerToken(authorization);
  if (!token) return { ok: false, status: 401, code: "missing_token" };
  if (!verifier || !audience) return { ok: false, status: 401, code: "invalid_token" };

  try {
    const identity = await verifier.verifyAccessToken(token, audience);
    if (!identity.subject || !identity.email || (!identity.emailVerified && !verifier.allowUnverifiedEmail)) {
      return { ok: false, status: 401, code: "email_not_verified" };
    }
    return { ok: true, identity };
  } catch {
    return { ok: false, status: 401, code: "invalid_token" };
  }
}

export function authorizeRole(user: AuthenticatedUser, required: AppRole): AuthResult {
  if (user.status !== "active") return { ok: false, status: 403, code: "account_unavailable" };
  if (required === "admin" && user.role !== "admin") {
    return { ok: false, status: 403, code: "admin_required" };
  }
  return { ok: true, user };
}
