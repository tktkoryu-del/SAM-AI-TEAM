import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { googleVideoReadiness } from "../server/generation/google";
import { checkKieCredentials, kieVideoReadiness } from "../server/generation/kie";
import { heygenVideoReadiness } from "../server/generation/heygen";
import { AGNES_MODEL } from "../server/generation/agnes";
import { selectVideoProvider } from "../server/generation/provider-selection";

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authenticationConfigured = (process.env.AUTH_MODE === "local" && Boolean(process.env.AUTH_JWT_SECRET && process.env.AUTH_JWT_SECRET.length >= 48)) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const storageConfigured = (process.env.OBJECT_STORAGE_MODE === "database" && databaseConfigured) || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.OBJECT_STORAGE_BUCKET);
  const requestedProvider = process.env.VIDEO_PROVIDER || "agnes";
  const selectedProvider = await selectVideoProvider();
  const falCredentialsConfigured = Boolean(process.env.FAL_KEY);
  const falMediaEnabled = falCredentialsConfigured && falMediaApproved();
  const falVideoConfigured = selectedProvider === "fal" && falCredentialsConfigured;
  const agnesConfigured = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY);
  const google = googleVideoReadiness();
  const kie = kieVideoReadiness();
  const heygen = heygenVideoReadiness();
  // Report raw provider configuration consistently with /api/config, even when
  // provider selection falls back to another engine.
  const googleConfigured = google.configured;
  const googleEnabled = google.enabled;
  const kieConfigured = kie.configured;
  const kieEnabled = kie.enabled;
  // Do not report KIE as ready merely because an environment variable exists.
  // This is a read-only credit/auth check; it never creates a generation task.
  const kieAuthVerified = kieConfigured && kieEnabled ? await checkKieCredentials() : false;
  const heygenConfigured = heygen.configured;
  const heygenEnabled = heygen.enabled;
  const selectedGoogleReady = selectedProvider === "google" && googleConfigured && googleEnabled;
  const selectedKieReady = selectedProvider === "kie" && kieConfigured && kieEnabled && kieAuthVerified;
  const selectedHeygenReady = selectedProvider === "heygen" && heygenConfigured && heygenEnabled;
  const videoProviderCredentialsConfigured =
    (selectedProvider === "fal" && falCredentialsConfigured) ||
    (selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY)) ||
    (selectedProvider === "google" && googleConfigured) ||
    (selectedProvider === "kie" && kieConfigured) ||
    (selectedProvider === "heygen" && heygenConfigured);
  const agnesFreeReady = selectedProvider === "agnes" && Boolean(process.env.AGNES_API_KEY) && AGNES_MODEL === "agnes-video-2.5-flash";
  const videoProviderConfigured = agnesFreeReady || selectedGoogleReady || selectedKieReady || selectedHeygenReady || (videoProviderCredentialsConfigured && videoGenerationApproved());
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
      videoGenerationApproved: videoGenerationApproved(), requestedVideoProvider: requestedProvider, selectedVideoProvider: selectedProvider, agnesFreeModelReady: agnesFreeReady, googleEnabled, kieConfigured, kieEnabled, kieAuthVerified, heygenConfigured, heygenEnabled,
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
      kieVideoGeneration: videoProviderConfigured && selectedProvider === "kie",
      heygenVideoGeneration: videoProviderConfigured && selectedProvider === "heygen",
      arabicTts: falMediaEnabled,
      lipSync: falMediaEnabled,
      musicGeneration: falMediaEnabled,
      subtitleRendering: falMediaEnabled,
      cloudProjects: databaseConnected && authenticationConfigured
    },
    note: "Video generation requires valid provider credentials. The Agnes 2.5 Flash promotional free model can run without paid billing approval; paid models remain blocked until explicit approval. KIE readiness additionally requires a successful read-only authentication check. Readiness does not prove a completed generation. Payment operations remain disabled."
  });
}
