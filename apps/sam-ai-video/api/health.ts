import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { googleVideoReadiness } from "../server/generation/google";
import { kieVideoReadiness } from "../server/generation/kie";
import { heygenVideoReadiness } from "../server/generation/heygen";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authenticationConfigured = (process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET && process.env.AUTH_JWT_SECRET.length >= 48)) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageConfigured = (process.env.OBJECT_STORAGE_MODE === "database" && databaseConfigured) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.OBJECT_STORAGE_BUCKET);
  const selectedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const falCredentialsConfigured = Boolean(process.env.FAL_KEY);
  const falMediaEnabled = falCredentialsConfigured && falMediaApproved();
  const falVideoConfigured = selectedProvider === "fal" && falCredentialsConfigured;
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();\n  const heygen = heygenVideoReadiness();
  const googleConfigured = selectedProvider === "google" && google.configured;
  const googleEnabled = selectedProvider === "google" && google.enabled;
  const kieConfigured = selectedProvider === "kie" && kie.configured;
  const kieEnabled = selectedProvider === "kie" && kie.enabled;\n  const heygenConfigured = selectedProvider === "heygen" && heygen.configured;\n  const heygenEnabled = selectedProvider === "heygen" && heygen.enabled;
  const videoProviderCredentialsConfigured = falVideoConfigured || agnesConfigured || googleConfigured || kieConfigured || heygenConfigured;
  const videoProviderConfigured = googleEnabled || kieEnabled && kieConfigured || heygenEnabled || (videoProviderCredentialsConfigured && videoGenerationApproved());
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
      videoProviderConfigured, videoProviderCredentialsConfigured,
      videoGenerationApproved: videoGenerationApproved(), googleEnabled, kieConfigured, kieEnabled, heygenConfigured: heygen.configured, heygenEnabled,
      falMediaEnabled, falCredentialsConfigured, agnesConfigured,
      paymentCredentialsConfigured: iyzicoConfigured,
      paymentsConfigured: false
    },
    capabilities: {
      persistentProjects: databaseConnected && authenticationConfigured,
      privateAssetStorage: databaseConnected && storageConfigured,
      videoGeneration: videoProviderConfigured,
      payments: false,
      mediaPipelineConfigured: falMediaEnabled,
      kieVideoGeneration: videoProviderConfigured && selectedProvider === "kie",\n      heygenVideoGeneration: videoProviderConfigured && selectedProvider === "heygen",
      arabicTts: falMediaEnabled,
      lipSync: falMediaEnabled,
      musicGeneration: falMediaEnabled,
      subtitleRendering: falMediaEnabled,
      cloudProjects: databaseConnected && authenticationConfigured
    },
    note: "External video and media generation require valid server credentials and explicit enablement. KIE video is independently enabled by KIE_VIDEO_ENABLED. Readiness does not prove a live generation. Payment operations remain disabled."
  });
}
