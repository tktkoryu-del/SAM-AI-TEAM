import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness } from "../server/generation/google";
import { kieVideoReadiness } from "../server/generation/kie";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { heygenVideoReadiness } from "../server/generation/heygen";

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
  const falVideoConfigured = selectedProvider === "fal" && falConfigured;
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();
  const heygen = heygenVideoReadiness();
  const googleReady = selectedProvider === "google" && google.enabled;
  const kieReady = selectedProvider === "kie" && kie.configured && kie.enabled;
  const videoReady = (agnesConfigured || falVideoConfigured) && videoGenerationApproved() || googleReady || kieReady || heygen.enabled;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: videoReady,
    videoProviderCredentialsConfigured: agnesConfigured || falVideoConfigured || (selectedProvider === "google" && google.configured) || (selectedProvider === "kie" && kie.configured) || (selectedProvider === "heygen" && heygen.configured),
    videoProvider: selectedProvider,
    videoProviderModel: selectedProvider === "kie" ? kie.model : selectedProvider === "google" ? google.model : selectedProvider === "heygen" ? heygen.model : null,
    kieConfigured: kie.configured,
    kieEnabled: kie.enabled,\n    heygenConfigured: heygen.configured,\n    heygenEnabled: heygen.enabled,
    mediaProviderConfigured: falMediaReady,
    mediaProviderCredentialsConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
