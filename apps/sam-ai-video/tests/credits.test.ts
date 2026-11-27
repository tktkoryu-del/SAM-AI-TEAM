import { describe, expect, it } from "vitest";
import { validateCreditMutation } from "../server/billing/credits";

describe("validateCreditMutation", () => {
  it("reserves credits without using floating point", () => {
    expect(validateCreditMutation(
      { available: 1250n, reserved: 0n },
      { operation: "reserve", amount: 250n, idempotencyKey: "job-1-reserve" },
    )).toEqual({ ok: true, next: { available: 1000n, reserved: 250n } });
  });

  it("rejects reservations above the available balance", () => {
    expect(validateCreditMutation(
      { available: 100n, reserved: 0n },
      { operation: "reserve", amount: 101n, idempotencyKey: "job-2-reserve" },
    )).toEqual({ ok: false, reason: "insufficient_credits" });
  });

  it("refunds a reserved amount back to available credits", () => {
    expect(validateCreditMutation(
      { available: 10n, reserved: 40n },
      { operation: "refund", amount: 40n, idempotencyKey: "job-3-refund" },
    )).toEqual({ ok: true, next: { available: 50n, reserved: 0n } });
  });

  it("rejects empty idempotency keys and non-positive amounts", () => {
    expect(validateCreditMutation(
      { available: 100n, reserved: 0n },
      { operation: "grant", amount: 1n, idempotencyKey: " " },
    )).toEqual({ ok: false, reason: "idempotency_key_required" });
    expect(validateCreditMutation(
      { available: 100n, reserved: 0n },
      { operation: "grant", amount: 0n, idempotencyKey: "grant-1" },
    )).toEqual({ ok: false, reason: "amount_must_be_positive" });
  });
});
