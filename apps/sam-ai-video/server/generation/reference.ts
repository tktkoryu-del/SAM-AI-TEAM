import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_SECONDS = 10 * 60;

function signingSecret(): string {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("REFERENCE_SIGNING_NOT_CONFIGURED");
  return secret;
}

function signature(assetId: string, expires: number): string {
  return createHmac("sha256", signingSecret()).update(assetId + "." + expires).digest("hex");
}

export function createReferenceImageUrl(assetId: string, baseUrl: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) {
    throw new Error("invalid_reference_asset_id");
  }
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.hostname !== "localhost" && base.hostname !== "127.0.0.1") {
    throw new Error("REFERENCE_BASE_URL_MUST_USE_HTTPS");
  }
  const expires = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const url = new URL("/api/assets/reference", base);
  url.searchParams.set("id", assetId);
  url.searchParams.set("expires", String(expires));
  url.searchParams.set("signature", signature(assetId, expires));
  return url.toString();
}

export function verifyReferenceImageToken(assetId: string, expiresValue: string, supplied: string): boolean {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) return false;
  if (!/^\\d{10}$/.test(expiresValue) || !/^[a-f0-9]{64}$/i.test(supplied)) return false;
  const expires = Number(expiresValue);
  const now = Math.floor(Date.now() / 1000);
  if (expires < now || expires > now + TOKEN_TTL_SECONDS + 30) return false;
  const expected = Buffer.from(signature(assetId, expires), "hex");
  const actual = Buffer.from(supplied, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
