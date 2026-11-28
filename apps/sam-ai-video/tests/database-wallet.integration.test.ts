import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { getPool, resolveAppUser } from "../server/db";
import { runMigrations } from "../server/migrate";
import { reserveGeneration, settleGeneration } from "../server/billing/service";
import { consumeRateLimit } from "../server/auth/rate-limit";

describe.skipIf(!process.env.DATABASE_URL)("PostgreSQL wallet and generation transactions", () => {
  beforeAll(async () => {
    await runMigrations();
  }, 30_000);

  it("enforces shared rate limits atomically across concurrent requests", async () => {
    const key = "rate-limit-test-" + randomUUID();
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeRateLimit(key, 3, 60_000)));
    expect(results.filter(Boolean)).toHaveLength(3);
    expect(results.filter(value => !value)).toHaveLength(5);
  });

  it("grants 50 welcome credits once and replays a reservation without double debit", async () => {
    const subject = "wallet-test-" + randomUUID();
    const email = subject + "@example.invalid";
    const user = await resolveAppUser(subject, email);
    await resolveAppUser(subject, email);

    const key = "integration-" + randomUUID();
    const input = {
      userId: user.id, prompt: "Integration test preview", durationSeconds: 5 as const,
      aspectRatio: "16:9" as const, reservedCredits: 20n, idempotencyKey: key,
    };
    const first = await reserveGeneration(input);
    const replay = await reserveGeneration(input);
    expect(first.replayed).toBe(false);
    expect(replay.replayed).toBe(true);
    expect(replay.job.id).toBe(first.job.id);

    const before = await getPool().query("SELECT available_credits,reserved_credits FROM wallets WHERE user_id=$1", [user.id]);
    expect(before.rows[0]).toMatchObject({ available_credits: "30", reserved_credits: "20" });

    await settleGeneration({
      jobId: String(first.job.id), userId: user.id, outcome: "succeeded",
      actualCredits: 12n, idempotencyKey: "settle-" + key,
    });
    const after = await getPool().query("SELECT available_credits,reserved_credits FROM wallets WHERE user_id=$1", [user.id]);
    expect(after.rows[0]).toMatchObject({ available_credits: "38", reserved_credits: "0" });

    const ledger = await getPool().query("SELECT entry_type,amount FROM credit_ledger WHERE user_id=$1 ORDER BY created_at,id", [user.id]);
    expect(new Set(ledger.rows.map((row: {entry_type:string}) => row.entry_type))).toEqual(new Set(["grant","reserve","refund","capture"]));
  });

  it("returns the full reservation on failure and rejects conflicting idempotency replays", async () => {
    const subject = "wallet-fail-" + randomUUID();
    const user = await resolveAppUser(subject, subject + "@example.invalid");
    const key = "failure-" + randomUUID();
    const input = {
      userId: user.id, prompt: "Failure test", durationSeconds: 8 as const,
      aspectRatio: "9:16" as const, reservedCredits: 15n, idempotencyKey: key,
    };
    const job = await reserveGeneration(input);
    await expect(reserveGeneration({...input, prompt:"Different prompt"})).rejects.toThrow("IDEMPOTENCY_CONFLICT");
    await settleGeneration({
      jobId: String(job.job.id), userId: user.id, outcome: "failed",
      idempotencyKey: "failed-" + key, failureCode: "integration_failure",
    });
    const wallet = await getPool().query("SELECT available_credits,reserved_credits FROM wallets WHERE user_id=$1", [user.id]);
    expect(wallet.rows[0]).toMatchObject({ available_credits: "50", reserved_credits: "0" });
  });
});
