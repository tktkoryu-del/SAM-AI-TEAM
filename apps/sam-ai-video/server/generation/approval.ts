export function isExplicitlyApproved(enabled: string | undefined, billingApproved: string | undefined): boolean {
  return enabled === "true" && billingApproved === "true";
}

export function videoGenerationApproved(env: NodeJS.ProcessEnv = process.env): boolean {
  return isExplicitlyApproved(env.VIDEO_GENERATION_ENABLED, env.VIDEO_GENERATION_BILLING_APPROVED);
}

export function falMediaApproved(env: NodeJS.ProcessEnv = process.env): boolean {
  return isExplicitlyApproved(env.FAL_MEDIA_ENABLED, env.FAL_MEDIA_BILLING_APPROVED);
}
