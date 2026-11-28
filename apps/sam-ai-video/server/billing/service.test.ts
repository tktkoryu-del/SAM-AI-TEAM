import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  calls: [] as Array<{ sql: string; params: unknown[] }>,
  handler: null as null | ((sql: string, params: unknown[]) => Promise<{ rows: any[]; rowCount?: number }>),
}));

vi.mock("../db", () => ({
  withTransaction: async (work: (client: any) => Promise<unknown>) => work({
    query: async (sql: string, params: unknown[] = []) => {
      state.calls.push({ sql, params });
      if (state.handler) return state.handler(sql, params);
      return { rows: [], rowCount: 0 };
    },
  }),
}));

import { reserveGeneration, settleGeneration } from "./service";

const reserveInput = {
  userId: "user-1", prompt: "A sunrise", durationSeconds: 5 as const,
  aspectRatio: "16:9" as const, reservedCredits: 25n, idempotencyKey: "request-1",
};

describe("generation credit transactions", () => {
  beforeEach(() => {
    state.calls = [];
    state.handler = async sql => {
      if (sql.includes("SELECT available_credits FROM wallets")) return { rows: [{ available_credits: "100" }] };
      if (sql.includes("SELECT id, status, prompt")) return { rows: [] };
      if (sql.includes("INSERT INTO generation_jobs")) return { rows: [{ id: "job-1", status: "queued", reserved_credits: "25" }] };
      return { rows: [], rowCount: 1 };
    };
  });

  it("reserves credits and writes the reservation ledger entry atomically", async () => {
    const result = await reserveGeneration(reserveInput);
    expect(result.replayed).toBe(false);
    expect(state.calls.some(call => call.sql.includes("UPDATE wallets SET available_credits=available_credits-$2"))).toBe(true);
    expect(state.calls.some(call => call.sql.includes("INSERT INTO credit_ledger") && call.sql.includes("'reserve'"))).toBe(true);
  });

  it("creates a durable zero-cost job without moving the wallet or writing a zero ledger entry", async () => {
    state.handler = async sql => {
      if (sql.includes("SELECT available_credits FROM wallets")) return { rows: [{ available_credits: "50" }] };
      if (sql.includes("SELECT id, status, prompt")) return { rows: [] };
      if (sql.includes("INSERT INTO generation_jobs")) return { rows: [{ id: "free-job", status: "queued", reserved_credits: "0" }] };
      return { rows: [], rowCount: 1 };
    };
    const result = await reserveGeneration({ ...reserveInput, reservedCredits: 0n, idempotencyKey: "free-1" });
    expect(result.job.id).toBe("free-job");
    expect(state.calls.some(call => call.sql.includes("UPDATE wallets"))).toBe(false);
    expect(state.calls.some(call => call.sql.includes("INSERT INTO credit_ledger"))).toBe(false);
  });

  it("replays the same idempotent request without reserving a second time", async () => {
    state.handler = async sql => {
      if (sql.includes("SELECT available_credits FROM wallets")) return { rows: [{ available_credits: "75" }] };
      if (sql.includes("SELECT id, status, prompt")) return { rows: [{ id: "job-1", status: "running", prompt: "A sunrise", duration_seconds: 5, aspect_ratio: "16:9", reserved_credits: "25" }] };
      return { rows: [], rowCount: 1 };
    };
    const result = await reserveGeneration(reserveInput);
    expect(result.replayed).toBe(true);
    expect(state.calls.some(call => call.sql.includes("UPDATE wallets"))).toBe(false);
    expect(state.calls.some(call => call.sql.includes("INSERT INTO generation_jobs"))).toBe(false);
  });

  it("refunds the full reservation when generation fails", async () => {
    state.handler = async sql => {
      if (sql.includes("SELECT id,status,reserved_credits,actual_credits")) return { rows: [{ id: "job-1", status: "running", reserved_credits: "25", actual_credits: null }] };
      if (sql.includes("SELECT reserved_credits FROM wallets")) return { rows: [{ reserved_credits: "25" }] };
      return { rows: [], rowCount: 1 };
    };
    await settleGeneration({ jobId: "job-1", userId: "user-1", outcome: "failed", idempotencyKey: "fail-1", failureCode: "provider_failed" });
    const walletUpdate = state.calls.find(call => call.sql.includes("UPDATE wallets SET available_credits=available_credits+$2"));
    expect(walletUpdate?.params).toEqual(["user-1", "25", "25"]);
    expect(state.calls.some(call => call.sql.includes("'refund'"))).toBe(true);
    expect(state.calls.some(call => call.sql.includes("'capture'"))).toBe(false);
    expect(state.calls.some(call => call.sql.includes("SET status=$2,actual_credits=$3"))).toBe(true);
  });

  it("captures actual usage and refunds unused credits after success", async () => {
    state.handler = async sql => {
      if (sql.includes("SELECT id,status,reserved_credits,actual_credits")) return { rows: [{ id: "job-1", status: "running", reserved_credits: "25", actual_credits: null }] };
      if (sql.includes("SELECT reserved_credits FROM wallets")) return { rows: [{ reserved_credits: "25" }] };
      return { rows: [], rowCount: 1 };
    };
    const result = await settleGeneration({ jobId: "job-1", userId: "user-1", outcome: "succeeded", actualCredits: 10n, idempotencyKey: "success-1" });
    expect(result).toMatchObject({ capturedCredits: "10", refundedCredits: "15" });
    expect(state.calls.some(call => call.sql.includes("'refund'"))).toBe(true);
    expect(state.calls.some(call => call.sql.includes("'capture'"))).toBe(true);
  });

  it("does not settle or refund a terminal job twice", async () => {
    state.handler = async sql => {
      if (sql.includes("SELECT id,status,reserved_credits,actual_credits")) return { rows: [{ id: "job-1", status: "failed", reserved_credits: "25", actual_credits: "0" }] };
      return { rows: [], rowCount: 1 };
    };
    const result = await settleGeneration({ jobId: "job-1", userId: "user-1", outcome: "failed", idempotencyKey: "fail-replay" });
    expect(result).toMatchObject({ status: "failed", replayed: true });
    expect(state.calls.some(call => call.sql.includes("UPDATE wallets"))).toBe(false);
    expect(state.calls.some(call => call.sql.includes("INSERT INTO credit_ledger"))).toBe(false);
  });
});
