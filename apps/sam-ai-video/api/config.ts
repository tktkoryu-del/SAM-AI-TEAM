import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness } from "../server/generation/google";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const falConfigured = Boolean(process.env.FAL_KEY);
  const falMediaReady = falConfigured && falMediaApproved();
  const agnesConfigured = process.env.VIDEO_PROVIDER === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const falVideoConfigured = process.env.VIDEO_PROVIDER === "fal" && falConfigured;
  const google = googleVideoReadiness();
  const googleReady = process.env.VIDEO_PROVIDER === "google" && google.enabled;
  const videoReady = (agnesConfigured || falVideoConfigured) && videoGenerationApproved() || googleReady;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: videoReady,
    videoProviderCredentialsConfigured: falConfigured || agnesConfigured || google.configured,
    mediaProviderConfigured: falMediaReady,
    mediaProviderCredentialsConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
