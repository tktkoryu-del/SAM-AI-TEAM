import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authenticationConfigured = (process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET && process.env.AUTH_JWT_SECRET.length >= 48)) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageConfigured = (process.env.OBJECT_STORAGE_MODE === "database" && databaseConfigured) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.OBJECT_STORAGE_BUCKET);
  const videoProviderConfigured = process.env.VIDEO_PROVIDER === "agnes" && Boolean(process.env.AGNES_API_KEY);
  let databaseConnected = false;
  if (databaseConfigured) {
    try {
      await getPool().query("SELECT 1");
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }
  }
  const ready = databaseConnected && authenticationConfigured && storageConfigured && videoProviderConfigured;
  return res.status(200).json({
    ok: true,
    service: "sam-ai-video-api",
    ready,
    readiness: {
      databaseConfigured,
      databaseConnected,
      authenticationConfigured,
      storageConfigured,
      videoProviderConfigured,
      paymentsConfigured: Boolean(process.env.PAYMENT_PROVIDER && process.env.PAYMENT_WEBHOOK_SECRET),
    },
    capabilities: {
      persistentProjects: databaseConnected && authenticationConfigured,
      privateAssetStorage: databaseConnected && storageConfigured,
      videoGeneration: videoProviderConfigured,
      payments: false,
    },
    note: "Database connectivity is checked with SELECT 1. Provider credentials and video/payment operations are not exercised by this endpoint.",
  });
}
