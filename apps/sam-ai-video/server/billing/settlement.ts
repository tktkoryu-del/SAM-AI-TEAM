export type GenerationOutcome = "succeeded" | "failed" | "cancelled";

export interface GenerationSettlement {
  actualCredits: bigint;
  refundedCredits: bigint;
  capturedCredits: bigint;
}

/**
 * Calculate the only valid settlement for a reserved generation.
 * Failed/cancelled jobs consume no credits; successful jobs may consume
 * any amount from zero through the original reservation. Zero is valid for
 * providers whose verified rate card is free.
 */
export function calculateGenerationSettlement(input: {
  reservedCredits: bigint;
  outcome: GenerationOutcome;
  actualCredits?: bigint;
}): GenerationSettlement {
  if (input.reservedCredits < 0n) throw new Error("INVALID_RESERVED_CREDITS");
  const actual = input.outcome === "succeeded" ? (input.actualCredits ?? input.reservedCredits) : 0n;
  if (actual < 0n || actual > input.reservedCredits) throw new Error("INVALID_ACTUAL_CREDITS");
  return {
    actualCredits: actual,
    refundedCredits: input.reservedCredits - actual,
    capturedCredits: actual,
  };
}
