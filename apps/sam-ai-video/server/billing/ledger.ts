import { withTransaction } from "../db";

export type LedgerAction = "reserve" | "capture" | "refund";

export interface LedgerResult {
  replayed: boolean;
  availableCredits: string;
  reservedCredits: string;
}

/**
 * Persist a credit movement and wallet update atomically.
 * The unique ledger idempotency key protects retries; FOR UPDATE serializes
 * concurrent mutations against the same wallet.
 */
export async function applyCreditMovement(input: {
  userId: string;
  action: LedgerAction;
  amount: bigint;
  idempotencyKey: string;
  jobId?: string;
  note?: string;
}): Promise<LedgerResult> {
  if (input.amount <= 0n) throw new Error("amount_must_be_positive");
  if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 200) throw new Error("invalid_idempotency_key");

  return withTransaction(async client => {
    const previous = await client.query(
      "SELECT user_id, entry_type, amount FROM credit_ledger WHERE idempotency_key=$1",
      [input.idempotencyKey],
    );
    if (previous.rows[0]) {
      const row = previous.rows[0];
      const expectedType = input.action;
      const expectedAmount = input.action === "refund" ? input.amount.toString() : (-input.amount).toString();
      if (row.user_id !== input.userId || row.entry_type !== expectedType || String(row.amount) !== expectedAmount) {
        throw new Error("idempotency_conflict");
      }
      const wallet = await client.query(
        "SELECT available_credits, reserved_credits FROM wallets WHERE user_id=$1",
        [input.userId],
      );
      if (!wallet.rows[0]) throw new Error("wallet_not_found");
      return {
        replayed: true,
        availableCredits: String(wallet.rows[0].available_credits),
        reservedCredits: String(wallet.rows[0].reserved_credits),
      };
    }

    const locked = await client.query(
      "SELECT available_credits, reserved_credits FROM wallets WHERE user_id=$1 FOR UPDATE",
      [input.userId],
    );
    if (!locked.rows[0]) throw new Error("wallet_not_found");
    const available = BigInt(locked.rows[0].available_credits);
    const reserved = BigInt(locked.rows[0].reserved_credits);
    let nextAvailable = available;
    let nextReserved = reserved;
    let ledgerAmount = -input.amount;

    if (input.action === "reserve") {
      if (available < input.amount) throw new Error("insufficient_credits");
      nextAvailable -= input.amount;
      nextReserved += input.amount;
    } else {
      if (reserved < input.amount) throw new Error("insufficient_reserved_credits");
      nextReserved -= input.amount;
      if (input.action === "refund") {
        nextAvailable += input.amount;
        ledgerAmount = input.amount;
      }
    }

    await client.query(
      "UPDATE wallets SET available_credits=$1, reserved_credits=$2, updated_at=now() WHERE user_id=$3",
      [nextAvailable.toString(), nextReserved.toString(), input.userId],
    );
    await client.query(
      "INSERT INTO credit_ledger (user_id, job_id, entry_type, amount, idempotency_key, note) VALUES ($1,$2,$3,$4,$5,$6)",
      [input.userId, input.jobId || null, input.action, ledgerAmount.toString(), input.idempotencyKey, input.note || null],
    );

    return {
      replayed: false,
      availableCredits: nextAvailable.toString(),
      reservedCredits: nextReserved.toString(),
    };
  });
}
