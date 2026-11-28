import { createHash } from "node:crypto";
import { getPool } from "../db";

/**
 * Atomically consumes one attempt from a shared fixed-window counter.
 * Only a SHA-256 digest of the caller key is persisted.
 */
export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  if (!key || !Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new Error("INVALID_RATE_LIMIT_CONFIGURATION");
  }

  const keyHash = createHash("sha256").update(key).digest("hex");
  const result = await getPool().query<{ attempts: number | string }>(
    `INSERT INTO auth_rate_limits (key_hash, attempts, window_started_at, expires_at)
     VALUES ($1, 1, now(), now() + ($3::bigint * interval '1 millisecond'))
     ON CONFLICT (key_hash) DO UPDATE SET
       attempts = CASE
         WHEN auth_rate_limits.expires_at <= now() THEN 1
         ELSE auth_rate_limits.attempts + 1
       END,
       window_started_at = CASE
         WHEN auth_rate_limits.expires_at <= now() THEN now()
         ELSE auth_rate_limits.window_started_at
       END,
       expires_at = CASE
         WHEN auth_rate_limits.expires_at <= now()
           THEN now() + ($3::bigint * interval '1 millisecond')
         ELSE auth_rate_limits.expires_at
       END
     RETURNING attempts`,
    [keyHash, limit, windowMs],
  );

  // Bound stale-row cleanup so auth requests do not trigger unbounded work.
  await getPool().query(
    "DELETE FROM auth_rate_limits WHERE key_hash IN (SELECT key_hash FROM auth_rate_limits WHERE expires_at <= now() LIMIT 100)",
  );

  return Number(result.rows[0]?.attempts ?? limit + 1) <= limit;
}
