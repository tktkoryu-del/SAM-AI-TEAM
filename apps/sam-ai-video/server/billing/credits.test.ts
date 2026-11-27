import { describe, expect, it } from "vitest";
import { validateCreditMutation, type CreditSnapshot } from "./credits";

const snapshot: CreditSnapshot = { available: 100n, reserved: 20n };
const mutation = (operation: "reserve" | "capture" | "refund" | "grant", amount = 10n, idempotencyKey = "test-key") => ({
  operation,
  amount,
  idempotencyKey,
});

describe("validateCreditMutation", () => {
  it("reserves available credits without changing the total", () => {
    expect(validateCreditMutation(snapshot, mutation("reserve"))).toEqual({
      ok: true,
      next: { available: 90n, reserved: 30n },
    });
  });

  it("rejects a reserve that exceeds the available balance", () => {
    expect(validateCreditMutation(snapshot, mutation("reserve", 101n))).toEqual({
      ok: false,
      reason: "insufficient_credits",
    });
  });

  it("captures reserved credits without returning them to available", () => {
    expect(validateCreditMutation(snapshot, mutation("capture", 15n))).toEqual({
      ok: true,
      next: { available: 100n, reserved: 5n },
    });
  });

  it("refunds reserved credits to the available balance", () => {
    expect(validateCreditMutation(snapshot, mutation("refund", 15n))).toEqual({
      ok: true,
      next: { available: 115n, reserved: 5n },
    });
  });

  it("rejects capture and refund above the reserved balance", () => {
    expect(validateCreditMutation(snapshot, mutation("capture", 21n))).toEqual({
      ok: false,
      reason: "insufficient_reserved_credits",
    });
    expect(validateCreditMutation(snapshot, mutation("refund", 21n))).toEqual({
      ok: false,
      reason: "insufficient_reserved_credits",
    });
  });

  it("grants credits without changing reserved credits", () => {
    expect(validateCreditMutation(snapshot, mutation("grant", 50n))).toEqual({
      ok: true,
      next: { available: 150n, reserved: 20n },
    });
  });

  it("rejects zero and negative amounts", () => {
    expect(validateCreditMutation(snapshot, mutation("grant", 0n))).toEqual({
      ok: false,
      reason: "amount_must_be_positive",
    });
    expect(validateCreditMutation(snapshot, mutation("reserve", -1n))).toEqual({
      ok: false,
      reason: "amount_must_be_positive",
    });
  });

  it("rejects blank idempotency keys", () => {
    expect(validateCreditMutation(snapshot, mutation("reserve", 1n, "   "))).toEqual({
      ok: false,
      reason: "idempotency_key_required",
    });
  });

  it("does not mutate the caller's snapshot", () => {
    const original = { ...snapshot };
    validateCreditMutation(snapshot, mutation("reserve"));
    expect(snapshot).toEqual(original);
  });
});
