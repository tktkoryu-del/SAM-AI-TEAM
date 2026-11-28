import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../server/db";
import { falMediaApproved, videoGenerationApproved } from "../server/generation/approval";
import { googleVideoReadiness } from "../server/generation/google";
import { kieVideoReadiness } from "../server/generation/kie";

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
  const kie = kieVideoReadiness();
  const kieSelected = selectedProvider === "kie";
  const kieTrialEnabled = kieSelected && kie.enabled && kie.freeTrialOnly;
  const kiePaidEnabled = kieSelected && kie.enabled && !kie.freeTrialOnly;
  const kieConfigured = kieSelected && kie.configured;
  const kieVideoEnabled = kieTrialEnabled || (kiePaidEnabled && videoGenerationApproved());
  const videoProviderConfigured = (agnesConfigured && videoGenerationApproved()) || googleVideoApproved || kieVideoEnabled;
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
      videoProviderConfigured,
      videoProviderCredentialsConfigured: agnesConfigured || googleConfigured || kieConfigured,
      videoGenerationApproved: videoGenerationApproved() || kieTrialEnabled,
      paidVideoProvidersDisabled: !googleVideoApproved && !kiePaidEnabled,
      googleVeo: { configured: google.configured, enabled: googleVideoApproved, model: google.model, billingApprovalRequired: true },
      kieSeedance: { configured: kie.configured, enabled: kieVideoEnabled, freeTrialOnly: kie.freeTrialOnly, model: kie.model, billingApprovalRequired: !kie.freeTrialOnly },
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
    note: "KIE Seedance may run only in explicitly configured free-trial mode or after separate billing approval. Google Veo and all payment processing remain disabled without explicit approval. A ready status does not prove a live generation."
  });
}
