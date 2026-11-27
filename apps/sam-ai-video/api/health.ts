import type { VercelRequest, VercelResponse } from "@vercel/node";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
  const videoConfigured = Boolean(process.env.VIDEO_PROVIDER && process.env.VIDEO_PROVIDER_API_KEY);
  return res.status(200).json({
    ok: true,
    service: "sam-ai-video-api",
    readiness: {
      databaseConfigured,
      authenticationConfigured: authConfigured,
      videoProviderConfigured: videoConfigured,
      paymentsConfigured: Boolean(process.env.PAYMENT_PROVIDER && process.env.PAYMENT_WEBHOOK_SECRET),
    },
    capabilities: {
      persistentProjects: databaseConfigured && authConfigured,
      videoGeneration: false,
      payments: false,
    },
    note: "Configuration presence only; this endpoint does not test connectivity or provider credentials.",
  });
}
