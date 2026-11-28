import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness } from "../server/generation/google";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const falConfigured = Boolean(process.env.FAL_KEY);
  const agnesConfigured = process.env.VIDEO_PROVIDER === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  const googleReady = process.env.VIDEO_PROVIDER === "google" && google.enabled;
  const selectedProvider = falConfigured ? "fal" : agnesConfigured ? "agnes" : googleReady ? "google" : null;
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: falConfigured || agnesConfigured || googleReady,
    videoProvider: selectedProvider,
    mediaProviderConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
