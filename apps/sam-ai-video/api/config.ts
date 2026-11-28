import type { VercelRequest, VercelResponse } from "@vercel/node";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { googleVideoReadiness } from "../server/generation/google";
import { kieVideoReadiness } from "../server/generation/kie";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const selectedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const falConfigured = Boolean(process.env.FAL_KEY);
  const falMediaReady = falConfigured && falMediaApproved();
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();
  const googleConfigured = selectedProvider === "google" && google.configured;
  const googleReady = selectedProvider === "google" && google.enabled &&
    videoGenerationApproved() && Number(process.env.GOOGLE_VIDEO_CREDITS_PER_SECOND) > 0;
  const kieReady = selectedProvider === "kie" && kie.enabled && (kie.freeTrialOnly || (videoGenerationApproved() && Number(process.env.KIE_VIDEO_CREDITS_PER_SECOND) > 0));
  const videoReady = (agnesConfigured && videoGenerationApproved()) || googleReady || kieReady;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: videoReady,
    videoProviderCredentialsConfigured: agnesConfigured || googleConfigured || (selectedProvider === "kie" && kie.configured),
    videoProvider: selectedProvider,
    kieVideo: { configured: kie.configured, enabled: kieReady, model: kie.model, freeTrialOnly: kie.freeTrialOnly, billingApprovalRequired: !kie.freeTrialOnly },
    googleVeo: {
      configured: google.configured,
      enabled: googleReady,
      model: google.model,
      billingApprovalRequired: true,
    },
    paidVideoProvidersDisabled: !(googleReady || (kieReady && !kie.freeTrialOnly)),
    mediaProviderConfigured: falMediaReady,
    mediaProviderCredentialsConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
