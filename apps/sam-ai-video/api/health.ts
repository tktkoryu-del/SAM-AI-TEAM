import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { googleVideoReadiness } from "../server/generation/google";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authenticationConfigured = (process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET && process.env.AUTH_JWT_SECRET.length >= 48)) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageConfigured = (process.env.OBJECT_STORAGE_MODE === "database" && databaseConfigured) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.OBJECT_STORAGE_BUCKET);
  const selectedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  const googleConfigured = selectedProvider === "google" && google.configured;
  const googleVideoApproved = selectedProvider === "google" && google.enabled &&
    videoGenerationApproved() && Number(process.env.GOOGLE_VIDEO_CREDITS_PER_SECOND) > 0;
  const videoProviderConfigured = (agnesConfigured && videoGenerationApproved()) || googleVideoApproved;
  const falCredentialsConfigured = Boolean(process.env.FAL_KEY);
  const falMediaEnabled = falCredentialsConfigured && falMediaApproved();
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
      videoProviderConfigured, videoProviderCredentialsConfigured: agnesConfigured || googleConfigured,
      videoGenerationApproved: videoGenerationApproved(), paidVideoProvidersDisabled: !googleVideoApproved,
      googleVeo: { configured: google.configured, enabled: googleVideoApproved, model: google.model, billingApprovalRequired: true },
      falMediaEnabled, falCredentialsConfigured,
      paymentCredentialsConfigured: iyzicoConfigured, paymentsConfigured: false
    },
    capabilities: {
      persistentProjects: databaseConnected && authenticationConfigured,
      privateAssetStorage: databaseConnected && storageConfigured,
      videoGeneration: videoProviderConfigured,
      payments: false,
      mediaPipelineConfigured: falMediaEnabled,
      arabicTts: falMediaEnabled,
      lipSync: falMediaEnabled,
      musicGeneration: falMediaEnabled,
      subtitleRendering: falMediaEnabled,
      cloudProjects: databaseConnected && authenticationConfigured
    },
    note: "Google Veo is configured as an optional server-side provider but remains disabled until explicit billing approval and an approved SAM credit rate are configured. A ready status does not prove a live generation."
  });
}
