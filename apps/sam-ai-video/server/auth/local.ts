import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { getPool } from "../db";
import type { TokenVerifier, VerifiedIdentity } from "./contracts";

const ISSUER = "sam-ai-video";
const AUDIENCE = process.env.AUTH_AUDIENCE || "authenticated";
function secret() {
  const value = process.env.AUTH_JWT_SECRET;
  if (!value || value.length < 48) throw new Error("LOCAL_AUTH_NOT_CONFIGURED");
  return new TextEncoder().encode(value);
}
export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  return { salt, hash: scryptSync(password, salt, 64).toString("hex") };
}
export function verifyPassword(password: string, salt: string, expected: string) {
  const actual = scryptSync(password, salt, 64);
  const target = Buffer.from(expected, "hex");
  return target.length === actual.length && timingSafeEqual(actual, target);
}
export async function issueLocalToken(user: { id: string; email: string }) {
  return new SignJWT({ email: user.email, auth_provider: "local" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(ISSUER).setAudience(AUDIENCE).setSubject(user.id)
    .setIssuedAt().setExpirationTime("8h").sign(secret());
}
export const localTokenVerifier: TokenVerifier = {
  allowUnverifiedEmail: true,
  async verifyAccessToken(token: string, expectedAudience: string): Promise<VerifiedIdentity> {
    const { payload } = await jwtVerify(token, secret(), {
      issuer: ISSUER, audience: expectedAudience, algorithms: ["HS256"],
    });
    if (payload.auth_provider !== "local" || typeof payload.sub !== "string" || typeof payload.email !== "string") {
      throw new Error("INVALID_LOCAL_TOKEN");
    }
    const result = await getPool().query(
      "SELECT u.id,u.email FROM app_users u JOIN auth_credentials c ON c.user_id=u.id WHERE u.id=$1 AND u.email=$2 AND u.status='active'",
      [payload.sub, payload.email.toLowerCase()],
    );
    if (!result.rowCount) throw new Error("LOCAL_ACCOUNT_NOT_FOUND");
    return { subject: "local:" + payload.sub, email: String(result.rows[0].email), emailVerified: false };
  },
};
export async function registerLocalAccount(email: string, password: string) {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 254) throw new Error("invalid_email");
  if (password.length < 10 || password.length > 128) throw new Error("weak_password");
  const { salt, hash } = hashPassword(password);
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const id = randomUUID();
    await client.query(
      "INSERT INTO app_users (id,email,auth_subject) VALUES ($1,$2,$3)",
      [id, normalized, "local:" + id],
    );
    await client.query("INSERT INTO auth_credentials(user_id,password_salt,password_hash) VALUES($1,$2,$3)", [id,salt,hash]);
    await client.query("INSERT INTO wallets(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING", [id]);
    await client.query("COMMIT");
    return { id, email: normalized };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if ((error as { code?: string })?.code === "23505") throw new Error("email_already_registered");
    throw error;
  } finally { client.release(); }
}
export function isValidLoginPasswordInput(password: unknown): password is string {
  return typeof password === "string" && password.length > 0 && password.length <= 128;
}

export async function authenticateLocalAccount(email: string, password: string) {
  if (!isValidLoginPasswordInput(password) || typeof email !== "string" || email.length > 254) {
    throw new Error("invalid_credentials");
  }
  const result = await getPool().query(
    "SELECT u.id,u.email,u.status,c.password_salt,c.password_hash FROM app_users u JOIN auth_credentials c ON c.user_id=u.id WHERE u.email=$1",
    [email.trim().toLowerCase()],
  );
  const row = result.rows[0];
  if (!row || row.status !== "active" || !verifyPassword(password, row.password_salt, row.password_hash)) {
    throw new Error("invalid_credentials");
  }
  return { id: String(row.id), email: String(row.email) };
}
