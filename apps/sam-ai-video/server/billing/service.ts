import { withTransaction } from "../db";
import { calculateGenerationSettlement } from "./settlement";
import { assertGenerationReplayMatches } from "./idempotency";

export interface ReserveGenerationInput {
  userId: string;
  prompt: string;
  durationSeconds: 4 | 5 | 6 | 8 | 10;
  aspectRatio: "16:9" | "9:16" | "1:1";
  reservedCredits: bigint;
  idempotencyKey: string;
}

export async function reserveGeneration(input: ReserveGenerationInput) {
  if (!input.prompt.trim() || input.prompt.length > 2000) throw new Error("INVALID_PROMPT");
  if (input.reservedCredits < 0n) throw new Error("INVALID_CREDIT_AMOUNT");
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
      assertGenerationReplayMatches(job, {
        prompt, durationSeconds: input.durationSeconds, aspectRatio: input.aspectRatio,
        reservedCredits: input.reservedCredits,
      });
      return { job, replayed: true };
    }
    if (BigInt(wallet.rows[0].available_credits) < input.reservedCredits) throw new Error("INSUFFICIENT_CREDITS");

    // A zero-cost free provider still gets a durable idempotent job, but does
    // not create a zero-value ledger row or move wallet balances.
    if (input.reservedCredits > 0n) {
      await client.query(
        "UPDATE wallets SET available_credits=available_credits-$2, reserved_credits=reserved_credits+$2, updated_at=now() WHERE user_id=$1",
        [input.userId, input.reservedCredits.toString()],
      );
    }
    const inserted = await client.query(
      `INSERT INTO generation_jobs (user_id,prompt,duration_seconds,aspect_ratio,reserved_credits,idempotency_key)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status,reserved_credits`,
      [input.userId,prompt,input.durationSeconds,input.aspectRatio,input.reservedCredits.toString(),idempotencyKey],
    );
    const job = inserted.rows[0];
    if (input.reservedCredits > 0n) {
      await client.query(
        `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
         VALUES ($1,$2,'reserve',$3,$4,$5,'Generation credit reservation')`,
        [input.userId,job.id,(-input.reservedCredits).toString(),input.reservedCredits.toString(),"reserve:"+input.userId+":"+idempotencyKey],
      );
    }
    return { job, replayed: false };
  });
}

export interface GenerationOutputAsset {
  id: string;
  storageKey: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  contentBytes: Buffer;
}

export async function settleGeneration(input: {
  jobId: string;
  userId: string;
  outcome: "succeeded" | "failed" | "cancelled";
  actualCredits?: bigint;
  idempotencyKey: string;
  failureCode?: string;
  outputAsset?: GenerationOutputAsset;
}) {
  if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 128) throw new Error("INVALID_IDEMPOTENCY_KEY");
  if (input.outputAsset && input.outcome !== "succeeded") throw new Error("OUTPUT_ASSET_REQUIRES_SUCCESS");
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
    if (input.outputAsset) {
      if (!input.outputAsset.contentBytes.length || input.outputAsset.byteSize !== input.outputAsset.contentBytes.length) {
        throw new Error("INVALID_OUTPUT_ASSET");
      }
      await client.query(
        "INSERT INTO assets(id,user_id,storage_key,mime_type,byte_size,sha256,visibility,upload_status,content_bytes) VALUES($1,$2,$3,$4,$5,$6,'private','ready',$7)",
        [input.outputAsset.id,input.userId,input.outputAsset.storageKey,input.outputAsset.mimeType,input.outputAsset.byteSize,input.outputAsset.sha256,input.outputAsset.contentBytes],
      );
    }
    if (reserved > 0n) {
      const wallet = await client.query("SELECT reserved_credits FROM wallets WHERE user_id=$1 FOR UPDATE",[input.userId]);
      if (!wallet.rows[0] || BigInt(wallet.rows[0].reserved_credits) < reserved) throw new Error("RESERVATION_INVARIANT_FAILED");
      await client.query(
        "UPDATE wallets SET available_credits=available_credits+$2, reserved_credits=reserved_credits-$3, updated_at=now() WHERE user_id=$1",
        [input.userId,refund.toString(),reserved.toString()],
      );
    }
    if (refund > 0n) await client.query(
      `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
       VALUES ($1,$2,'refund',$3,$4,$5,'Unused generation credits returned')`,
      [input.userId,input.jobId,refund.toString(),(-refund).toString(),"refund:"+input.jobId],
    );
    if (actual > 0n) await client.query(
      `INSERT INTO credit_ledger (user_id,job_id,entry_type,amount,reserved_delta,idempotency_key,note)
       VALUES ($1,$2,'capture','0',$3,$4,'Generation credits consumed')`,
      [input.userId,input.jobId,(-actual).toString(),"capture:"+input.jobId],
    );
    await client.query(
      "UPDATE generation_jobs SET status=$2,actual_credits=$3,output_asset_id=COALESCE($4,output_asset_id),failure_code=$5,completed_at=now() WHERE id=$1",
      [input.jobId,input.outcome,actual.toString(),input.outputAsset?.id ?? null,input.failureCode ?? null],
    );
    return { status: input.outcome, replayed: false, refundedCredits: refund.toString(), capturedCredits: actual.toString() };
  });
}
