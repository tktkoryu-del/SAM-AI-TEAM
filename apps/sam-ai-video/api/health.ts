import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authenticationConfigured = (process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET && process.env.AUTH_JWT_SECRET.length >= 48)) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageConfigured = (process.env.OBJECT_STORAGE_MODE === "database" && databaseConfigured) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.OBJECT_STORAGE_BUCKET);
  const falConfigured = Boolean(process.env.FAL_KEY);
  const agnesConfigured = process.env.VIDEO_PROVIDER === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const videoProviderConfigured = falConfigured || agnesConfigured;
  const iyzicoConfigured = Boolean(process.env.IYZI_API_KEY && process.env.IYZI_SECRET_KEY && process.env.IYZI_BASE_URL);
  let databaseConnected = false;
  if (databaseConfigured) {
    try { await getPool().query("SELECT 1"); databaseConnected = true; }
    catch { databaseConnected = false; }
  }
  const ready = databaseConnected && authenticationConfigured && storageConfigured && videoProviderConfigured;
  return res.status(200).json({
    ok: true, service: "sam-ai-video-api", ready,
    readiness: {
      databaseConfigured, databaseConnected, authenticationConfigured, storageConfigured,
      videoProviderConfigured, falConfigured, agnesConfigured,
      paymentCredentialsConfigured: iyzicoConfigured,
      paymentsConfigured: false
    },
    capabilities: {
      persistentProjects: databaseConnected && authenticationConfigured,
      privateAssetStorage: databaseConnected && storageConfigured,
      videoGeneration: videoProviderConfigured,
      payments: false,
      mediaPipelineConfigured: falConfigured,
      arabicTts: falConfigured,
      lipSync: falConfigured,
      musicGeneration: falConfigured,
      subtitleRendering: falConfigured,
      cloudProjects: databaseConnected && authenticationConfigured
    },
    note: "Media APIs are wired to fal queue endpoints and require FAL_KEY plus provider credits. Readiness indicates credentials are configured, not that a paid generation has been executed. Payment operations remain disabled."
  });
}
