export type CreditOperation = "reserve" | "capture" | "refund" | "grant";

export interface CreditSnapshot {
  available: bigint;
  reserved: bigint;
}

export interface CreditMutation {
  operation: CreditOperation;
  amount: bigint;
  idempotencyKey: string;
}

/**
 * Pure validation for a future transactional database service.
 * Persist mutations and ledger entries in one DB transaction; never trust
 * amounts or balances supplied by a browser.
 */
export function validateCreditMutation(
  snapshot: CreditSnapshot,
  mutation: CreditMutation,
): { ok: true; next: CreditSnapshot } | { ok: false; reason: string } {
  if (mutation.amount <= 0n) return { ok: false, reason: "amount_must_be_positive" };
  if (!mutation.idempotencyKey.trim()) return { ok: false, reason: "idempotency_key_required" };

  switch (mutation.operation) {
    case "reserve":
      if (snapshot.available < mutation.amount) return { ok: false, reason: "insufficient_credits" };
      return { ok: true, next: { available: snapshot.available - mutation.amount, reserved: snapshot.reserved + mutation.amount } };
    case "capture":
      if (snapshot.reserved < mutation.amount) return { ok: false, reason: "insufficient_reserved_credits" };
      return { ok: true, next: { available: snapshot.available, reserved: snapshot.reserved - mutation.amount } };
    case "refund":
      if (snapshot.reserved < mutation.amount) return { ok: false, reason: "insufficient_reserved_credits" };
      return { ok: true, next: { available: snapshot.available + mutation.amount, reserved: snapshot.reserved - mutation.amount } };
    case "grant":
      return { ok: true, next: { available: snapshot.available + mutation.amount, reserved: snapshot.reserved } };
  }
}
