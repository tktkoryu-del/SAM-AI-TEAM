import type { LedgerAction } from "./ledger";

export interface ExistingLedgerEntry {
  user_id: string;
  entry_type: string;
  amount: string | number;
  reserved_delta: string | number;
}

export function assertLedgerReplayMatches(
  existing: ExistingLedgerEntry,
  input: { userId: string; action: LedgerAction; amount: bigint },
): void {
  const expectedAmount = input.action === "refund"
    ? input.amount.toString()
    : input.action === "capture" ? "0" : (-input.amount).toString();
  const expectedReservedDelta = input.action === "reserve"
    ? input.amount.toString()
    : (-input.amount).toString();

  if (
    existing.user_id !== input.userId ||
    existing.entry_type !== input.action ||
    String(existing.amount) !== expectedAmount ||
    String(existing.reserved_delta) !== expectedReservedDelta
  ) {
    throw new Error("idempotency_conflict");
  }
}
