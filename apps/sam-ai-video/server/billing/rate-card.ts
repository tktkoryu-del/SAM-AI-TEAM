/**
 * Server-owned SAM credit reservation policy.
 * Agnes is currently listed by the project as the free preview provider.
 * Paid providers intentionally remain unavailable until a separately
 * approved rate card and billing authorization exist.
 */
export function generationReservationForProvider(provider: string): bigint {
  if (provider === "agnes") return 0n;
  throw new Error("PAID_GENERATION_DISABLED");
}
