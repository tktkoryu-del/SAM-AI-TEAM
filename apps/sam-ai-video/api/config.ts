import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness } from "../server/generation/google";
import { checkKieCredentials, kieVideoReadiness } from "../server/generation/kie";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { heygenVideoReadiness } from "../server/generation/heygen";
import { AGNES_MODEL } from "../server/generation/agnes";
import { selectVideoProvider } from "../server/generation/provider-selection";
import { replicateVideoReadiness } from "../server/generation/replicate";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const requestedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const selectedProvider = await selectVideoProvider();
  const falConfigured = Boolean(process.env.FAL_KEY);
  const falMediaReady = falConfigured && falMediaApproved();
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const falVideoConfigured = selectedProvider === "fal" && falConfigured;
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();
  // Read-only credit endpoint check: verifies credentials without creating a paid task.
  const kieAuthVerified = kie.configured && kie.enabled ? await checkKieCredentials() : false;
  const heygen = heygenVideoReadiness();
  const replicate = replicateVideoReadiness();
  const googleReady = selectedProvider === "google" && google.enabled;
  const kieReady = selectedProvider === "kie" && kie.configured && kie.enabled && kieAuthVerified;
  const agnesFreeReady = agnesConfigured && AGNES_MODEL === "agnes-video-2.5-flash";
  const replicateReady = selectedProvider === "replicate" && replicate.configured && replicate.enabled;
  const videoReady = replicateReady || agnesFreeReady || ((agnesConfigured || falVideoConfigured) && videoGenerationApproved()) || googleReady || kieReady || heygen.enabled;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: videoReady,
    videoProviderCredentialsConfigured: replicate.configured || agnesConfigured || falVideoConfigured || (selectedProvider === "google" && google.configured) || (selectedProvider === "kie" && kie.configured) || (selectedProvider === "heygen" && heygen.configured),
    videoProvider: selectedProvider,
    requestedVideoProvider: requestedProvider,
    videoProviderFallbackReason: requestedProvider === "kie" && selectedProvider === "agnes"
      ? process.env.KIE_VIDEO_ENABLED === "true" ? "kie_auth_failed_using_free_agnes" : "kie_disabled_using_free_agnes"
      : null,
    videoProviderModel: selectedProvider === "replicate" ? replicate.model : selectedProvider === "kie" ? kie.model : selectedProvider === "google" ? google.model : selectedProvider === "heygen" ? heygen.model : selectedProvider === "agnes" ? AGNES_MODEL : null,
    kieConfigured: kie.configured,
    kieEnabled: kie.enabled,
    kieAuthVerified,
    heygenConfigured: heygen.configured,
    heygenEnabled: heygen.enabled,
    replicateConfigured: replicate.configured,
    replicateEnabled: replicate.enabled,
    replicateModel: replicate.model,
    mediaProviderConfigured: falMediaReady,
    mediaProviderCredentialsConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
