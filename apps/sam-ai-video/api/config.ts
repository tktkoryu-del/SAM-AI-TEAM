import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness } from "../server/generation/google";
import { checkKieCredentials, kieVideoReadiness } from "../server/generation/kie";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { heygenVideoReadiness } from "../server/generation/heygen";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const selectedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const falConfigured = Boolean(process.env.FAL_KEY);
  const falMediaReady = falConfigured && falMediaApproved();
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const falVideoConfigured = selectedProvider === "fal" && falConfigured;
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();
  // Read-only credit endpoint check: verifies credentials without creating a paid task.
  const kieAuthVerified = kie.configured && kie.enabled ? await checkKieCredentials() : false;
  const heygen = heygenVideoReadiness();
  const googleReady = selectedProvider === "google" && google.enabled;
  const kieReady = selectedProvider === "kie" && kie.configured && kie.enabled && kieAuthVerified;
  const videoReady = (agnesConfigured || falVideoConfigured) && videoGenerationApproved() || googleReady || kieReady || heygen.enabled;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: videoReady,
    videoProviderCredentialsConfigured: agnesConfigured || falVideoConfigured || (selectedProvider === "google" && google.configured) || (selectedProvider === "kie" && kie.configured) || (selectedProvider === "heygen" && heygen.configured),
    videoProvider: selectedProvider,
    videoProviderModel: selectedProvider === "kie" ? kie.model : selectedProvider === "google" ? google.model : selectedProvider === "heygen" ? heygen.model : null,
    kieConfigured: kie.configured,
    kieEnabled: kie.enabled,
    kieAuthVerified,
    heygenConfigured: heygen.configured,
    heygenEnabled: heygen.enabled,
    mediaProviderConfigured: falMediaReady,
    mediaProviderCredentialsConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
