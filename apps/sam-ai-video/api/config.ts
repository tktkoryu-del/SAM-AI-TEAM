import type { VercelRequest, VercelResponse } from "@vercel/node";
import { googleVideoReadiness,GOOGLE_VIDEO_MODEL } from "../server/generation/google";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const localAuth = process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET);
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  const falConfigured = Boolean(process.env.FAL_KEY);
  const agnesConfigured = process.env.VIDEO_PROVIDER === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  return res.status(200).json({
    authConfigured: localAuth || Boolean(url && anonKey),
    authMode: localAuth ? "local" : "supabase",
    videoProviderConfigured: falConfigured || agnesConfigured || google.configured,
    videoProvider: process.env.VIDEO_PROVIDER === "google" ? "google" : falConfigured ? "fal" : agnesConfigured ? "agnes" : null,
    googleVideo: { ...google, model: GOOGLE_VIDEO_MODEL },
    mediaProviderConfigured: falConfigured,
    paymentsConfigured: false,
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null
  });
}
