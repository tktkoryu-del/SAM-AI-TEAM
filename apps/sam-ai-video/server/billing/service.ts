import { withTransaction } from "../db";
import { calculateGenerationSettlement } from "./settlement";

export interface ReserveGenerationInput {
  userId: string;
  prompt: string;
  durationSeconds: 5 | 8 | 10;
  aspectRatio: "16:9" | "9:16" | "1:1";
  reservedCredits: bigint;
  idempotencyKey: string;
}

export async function reserveGeneration(input: ReserveGenerationInput) {
  if (!input.prompt.trim() || input.prompt.length > 2000) throw new Error("INVALID_PROMPT");
  if (input.reservedCredits <= 0n) throw new Error("INVALID_CREDIT_AMOUNT");
  if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 128) throw new Error("INVALID_IDEMPOTENCY_KEY");

  const prompt = input.prompt.trim();
  const idempotencyKey = input.idempotencyKey.trim();

  return withTransaction(async client => {
    const wallet = await client.query(
      "SELECT available_credits FROM wallets WHERE user_id=$1 FOR UPDATE",
      [input.userId],
    );
    if (!wallet.rows[0]) throw new Error("WALLET_NOT_FOUND");

    // Serialize requests per wallet before checking the idempotency key.
    const existing = await client.query(
      "SELECT id, status, prompt, duration_seconds, aspect_ratio, reserved_credits FROM generation_jobs WHERE user_id=$1 AND idempotency_key=$2",
      [input.userId, idempotencyKey],
    );
    if (existing.rows[0]) {
      const job = existing.rows[0];
      if (job.prompt !== prompt || Number(job.duration_seconds) !== input.durationSeconds ||
          job.aspect_ratio !== input.aspectRatio || BigInt(job.reserved_credits) !== input.reservedCredits) {
        throw new Error("IDEMPOTENCY_CONFLICT");
      }
      return { job, replayed: true };
    }
    if (BigInt(wallet.rows[0].available_credits) < input.reservedCredits) throw new Error("INSUFFICIENT_CREDITS");

    await client.query(
      "UPDATE wallets SET available_credits=available_credits-$2, reserved_credits=reserved_credits+$2, updated_at=now() WHERE user_id=$1",
      [input.userId, input.reservedCredits.toString()],
    );
    const inserted = await client.query(
      `INSERT INTO generation_jobs (user_id,prompt,duration_seconds,aspect_ratio,reserved_credits,idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status,reserved_credits`,
      [input.userId,prompt,input.durationSeconds,input.aspectRatio,input.reservedCredits.toString(),idempotencyKey],
    );
    const job = inserted.rows[0];
    await client.query(
      `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
       VALUES ($1,$2,'reserve',$3,$4,$5,'Generation credit reservation')`,
      [input.userId,job.id,(-input.reservedCredits).toString(),input.reservedCredits.toString(),"reserve:"+idempotencyKey],
    );
    return { job, replayed: false };
  });
}

export async function settleGeneration(input: {
  jobId: string; userId: string; outcome: "succeeded" | "failed" | "cancelled";
  actualCredits?: bigint; idempotencyKey: string;
}) {
  if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 128) throw new Error("INVALID_IDEMPOTENCY_KEY");
  return withTransaction(async client => {
    const locked = await client.query(
      "SELECT id,status,reserved_credits,actual_credits FROM generation_jobs WHERE id=$1 AND user_id=$2 FOR UPDATE",
      [input.jobId,input.userId],
    );
    const job = locked.rows[0];
    if (!job) throw new Error("JOB_NOT_FOUND");
    const reserved = BigInt(job.reserved_credits);
    const settlement = calculateGenerationSettlement({ reservedCredits: reserved, outcome: input.outcome, actualCredits: input.actualCredits });
    const actual = settlement.actualCredits;
    const refund = settlement.refundedCredits;
    if (["succeeded","failed","cancelled"].includes(job.status)) {
      if (job.status !== input.outcome || BigInt(job.actual_credits ?? "0") !== actual) {
        throw new Error("SETTLEMENT_CONFLICT");
      }
      return { status: job.status, replayed: true };
    }
    const wallet = await client.query("SELECT reserved_credits FROM wallets WHERE user_id=$1 FOR UPDATE",[input.userId]);
    if (!wallet.rows[0] || BigInt(wallet.rows[0].reserved_credits) < reserved) throw new Error("RESERVATION_INVARIANT_FAILED");
    await client.query(
      "UPDATE wallets SET available_credits=available_credits+$2, reserved_credits=reserved_credits-$3, updated_at=now() WHERE user_id=$1",
      [input.userId,refund.toString(),reserved.toString()],
    );
    if (refund > 0n) await client.query(
      `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
       VALUES ($1,$2,'refund',$3,$4,$5,'Unused generation credits returned') ON CONFLICT (idempotency_key) DO NOTHING`,
      [input.userId,input.jobId,refund.toString(),(-refund).toString(),"refund:"+input.idempotencyKey],
    );
    if (actual > 0n) await client.query(
      `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
       VALUES ($1,$2,'capture',$3,$4,$5,'Generation credits consumed') ON CONFLICT (idempotency_key) DO NOTHING`,
      [input.userId,input.jobId,"0",(-actual).toString(),"capture:"+input.idempotencyKey],
    );
    await client.query(
      "UPDATE generation_jobs SET status=$2,actual_credits=$3,completed_at=now() WHERE id=$1",
      [input.jobId,input.outcome,actual.toString()],
    );
    return { status: input.outcome, replayed: false, refundedCredits: refund.toString(), capturedCredits: actual.toString() };
  });
}
