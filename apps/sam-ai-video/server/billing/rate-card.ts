/**
 * Server-owned SAM credit reservation policy.
 * Paid Google Veo generation stays unavailable until the owner configures
 * an explicit SAM credit rate and separately approves provider billing.
 */
export function generationReservationForProvider(provider: string, durationSeconds = 0): bigint {
  if (provider === "agnes") return 0n;
  if (provider === "kie") {
    if (process.env.KIE_FREE_TRIAL_ONLY === "true") return 0n;
    const rate = Number(process.env.KIE_VIDEO_CREDITS_PER_SECOND || "");
    const approved = process.env.KIE_VIDEO_ENABLED === "true" && process.env.KIE_VIDEO_BILLING_APPROVED === "true";
    if (!approved || !Number.isSafeInteger(rate) || rate <= 0 || !Number.isSafeInteger(durationSeconds) || durationSeconds <= 0) throw new Error("PAID_GENERATION_DISABLED");
    return BigInt(rate) * BigInt(durationSeconds);
  }
  if (provider === "google") {
    const rate = Number(process.env.GOOGLE_VIDEO_CREDITS_PER_SECOND || "");
    const approved = process.env.GOOGLE_VIDEO_ENABLED === "true" &&
      process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true";
    if (!approved || !Number.isSafeInteger(rate) || rate <= 0 ||
        !Number.isSafeInteger(durationSeconds) || durationSeconds <= 0) {
      throw new Error("PAID_GENERATION_DISABLED");
    }
    return BigInt(rate) * BigInt(durationSeconds);
  }
  throw new Error("PAID_GENERATION_DISABLED");
}
