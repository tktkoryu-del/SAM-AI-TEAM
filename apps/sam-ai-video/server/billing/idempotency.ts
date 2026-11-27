export interface ExistingGenerationRequest {
  prompt: string;
  duration_seconds: number | string;
  aspect_ratio: string;
  reserved_credits: string | number | bigint;
}

/** Reject reuse of an idempotency key for a different generation request. */
export function assertGenerationReplayMatches(existing: ExistingGenerationRequest, input: {
  prompt: string;
  durationSeconds: number;
  aspectRatio: string;
  reservedCredits: bigint;
}): void {
  if (existing.prompt !== input.prompt.trim() ||
      Number(existing.duration_seconds) !== input.durationSeconds ||
      existing.aspect_ratio !== input.aspectRatio ||
      BigInt(existing.reserved_credits) !== input.reservedCredits) {
    throw new Error("IDEMPOTENCY_CONFLICT");
  }
}
