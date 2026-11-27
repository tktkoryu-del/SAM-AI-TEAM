import { describe, expect, it } from "vitest";
import { assertLedgerReplayMatches } from "./ledger-idempotency";

const base = { user_id: "user-1", entry_type: "reserve", amount: "-25", reserved_delta: "25" };

describe("assertLedgerReplayMatches", () => {
  it("accepts an exact reserve replay", () => {
    expect(() => assertLedgerReplayMatches(base, { userId: "user-1", action: "reserve", amount: 25n })).not.toThrow();
  });
  it("accepts capture and refund ledger shapes", () => {
    expect(() => assertLedgerReplayMatches(
      { ...base, entry_type: "capture", amount: "0", reserved_delta: "-10" },
      { userId: "user-1", action: "capture", amount: 10n },
    )).not.toThrow();
    expect(() => assertLedgerReplayMatches(
      { ...base, entry_type: "refund", amount: "10", reserved_delta: "-10" },
      { userId: "user-1", action: "refund", amount: 10n },
    )).not.toThrow();
  });
  it.each([
    [{ ...base, user_id: "user-2" }, { userId: "user-1", action: "reserve" as const, amount: 25n }],
    [{ ...base, entry_type: "refund" }, { userId: "user-1", action: "reserve" as const, amount: 25n }],
    [{ ...base, amount: "-24" }, { userId: "user-1", action: "reserve" as const, amount: 25n }],
    [{ ...base, reserved_delta: "24" }, { userId: "user-1", action: "reserve" as const, amount: 25n }],
  ])("rejects mismatched replay data", (existing, input) => {
    expect(() => assertLedgerReplayMatches(existing, input)).toThrow("idempotency_conflict");
  });
});
