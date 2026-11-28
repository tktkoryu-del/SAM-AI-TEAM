import { GoogleAuth } from "google-auth-library";

const MODEL = process.env.GOOGLE_VIDEO_MODEL || "gemini-omni-1.2-flash";
const PROJECT = process.env.GOOGLE_CLOUD_PROJECT || "";
const BASE = "https://aiplatform.googleapis.com/v1beta1/projects";

export interface GoogleVideoTask {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  videoUrl?: string;
  error?: string;
  inlineData?: string;
}

function isEnabled(): boolean {
  // Fail closed: code/configuration alone can never enable billable generation.
  return process.env.GOOGLE_VIDEO_ENABLED === "true" &&
    process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true";
}

export function googleVideoReadiness() {
  const credentialsConfigured = Boolean(
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
  return {
    configured: Boolean(PROJECT && credentialsConfigured),
    enabled: isEnabled(),
    model: MODEL,
    projectConfigured: Boolean(PROJECT),
    credentialsConfigured,
    requiresBillingApproval: true,
  };
}

async function accessToken(): Promise<string> {
  if (!PROJECT) throw new Error("GOOGLE_VIDEO_NOT_CONFIGURED");
  const json = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const auth = new GoogleAuth({
    ...(json ? { credentials: JSON.parse(json) } : {}),
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error("GOOGLE_AUTH_FAILED");
  return token.token;
}

function apiUrl(path = ""): string {
  return `${BASE}/${encodeURIComponent(PROJECT)}/locations/global/interactions${path}`;
}

export async function submitGoogleVideo(input: {
  prompt: string;
  duration: number;
  aspectRatio: string;
}): Promise<string> {
  if (!isEnabled()) throw new Error("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
  if (![5, 8, 10].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");

  const token = await accessToken();
  const response = await fetch(apiUrl(), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      background: true,
      store: true,
      stream: false,
      input: [{ type: "text", text: input.prompt }],
      response_format: [{
        type: "video",
        delivery: "inline",
        aspect_ratio: input.aspectRatio,
        resolution: "720p",
        duration: `${input.duration}s`,
      }],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("GOOGLE_AUTH_OR_PERMISSION_FAILED");
    if (response.status === 429) throw new Error("provider_rate_limited");
    if (response.status === 402) throw new Error("provider_billing_blocked");
    throw new Error("GOOGLE_VIDEO_SUBMIT_FAILED");
  }
  const body = await response.json() as Record<string, unknown>;
  const id = typeof body.id === "string" ? body.id : "";
  if (!id || id.length > 256) throw new Error("provider_invalid_response");
  return id;
}

export async function pollGoogleVideo(id: string): Promise<GoogleVideoTask> {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new Error("provider_task_id_invalid");
  const token = await accessToken();
  const response = await fetch(apiUrl("/" + encodeURIComponent(id)), {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("provider_rate_limited");
    throw new Error("provider_poll_failed");
  }
  const body = await response.json() as Record<string, unknown>;
  const raw = String(body.status || "").toLowerCase();
  if (raw === "failed" || raw === "cancelled") {
    return { id, status: "failed", progress: null, error: "GOOGLE_VIDEO_GENERATION_FAILED" };
  }
  if (raw !== "completed" && raw !== "succeeded") {
    return { id, status: "running", progress: null };
  }
  const steps = Array.isArray(body.steps) ? body.steps as Array<Record<string, unknown>> : [];
  for (const step of steps) {
    const items = Array.isArray(step.content) ? step.content as Array<Record<string, unknown>> : [];
    for (const item of items) {
      if (item.type === "video" && typeof item.data === "string" && item.data.length > 0) {
        return { id, status: "succeeded", progress: 100, inlineData: item.data };
      }
    }
  }
  return { id, status: "failed", progress: 100, error: "GOOGLE_VIDEO_OUTPUT_MISSING" };
}

export async function downloadGoogleVideo(data: string): Promise<{ bytes: Buffer; mime: string }> {
  if (data.length > 140_000_000) throw new Error("provider_video_too_large");
  const bytes = Buffer.from(data, "base64");
  if (!bytes.length || bytes.length > 100 * 1024 * 1024) throw new Error("provider_video_too_large");
  return { bytes, mime: "video/mp4" };
}

export const GOOGLE_VIDEO_MODEL = MODEL;
