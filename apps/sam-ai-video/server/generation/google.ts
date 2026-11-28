const MODEL = process.env.GOOGLE_VIDEO_MODEL || "gemini-omni-1.2-flash";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export interface GoogleVideoTask {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  videoUrl?: string;
  error?: string;
  inlineData?: string;
}

function isEnabled(): boolean {
  return process.env.GOOGLE_VIDEO_ENABLED === "true" &&
    process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true";
}

function apiKey(): string {
  const key = process.env.GEMINI_API_KEY || "";
  if (!key) throw new Error("GOOGLE_VIDEO_NOT_CONFIGURED");
  return key;
}

export function googleVideoReadiness() {
  const credentialsConfigured = Boolean(process.env.GEMINI_API_KEY);
  return {
    configured: credentialsConfigured,
    enabled: isEnabled() && credentialsConfigured,
    model: MODEL,
    projectConfigured: false,
    credentialsConfigured,
    requiresBillingApproval: true,
  };
}

async function googleFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(API_BASE + path, {
    ...init,
    headers: {
      "x-goog-api-key": apiKey(),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
    signal: init.signal || AbortSignal.timeout(150_000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("GOOGLE_AUTH_OR_PERMISSION_FAILED");
    if (response.status === 429) throw new Error("provider_rate_limited");
    if (response.status === 402) throw new Error("provider_billing_blocked");
    throw new Error("GOOGLE_VIDEO_REQUEST_FAILED");
  }
  return response;
}

export async function submitGoogleVideo(input: {
  prompt: string;
  duration: number;
  aspectRatio: string;
}): Promise<string> {
  if (!isEnabled()) throw new Error("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
  if (![5, 8, 10].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");

  const response = await googleFetch("/interactions", {
    method: "POST",
    body: JSON.stringify({
      model: MODEL,
      input: input.prompt,
      response_format: {
        type: "video",
        delivery: "uri",
        aspect_ratio: input.aspectRatio,
        duration: input.duration + "s",
      },
    }),
  });
  const body = await response.json() as Record<string, unknown>;
  const steps = Array.isArray(body.steps) ? body.steps as Array<Record<string, unknown>> : [];
  let uri = "";
  for (const step of steps) {
    const items = Array.isArray(step.content) ? step.content as Array<Record<string, unknown>> : [];
    for (const item of items) {
      if (item.type === "video" && typeof item.uri === "string") uri = item.uri;
    }
  }
  if (!uri && body.output_video && typeof body.output_video === "object") {
    const output = body.output_video as Record<string, unknown>;
    if (typeof output.uri === "string") uri = output.uri;
  }
  const match = uri.match(/\/files\/([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error("GOOGLE_VIDEO_OUTPUT_MISSING");
  return match[1];
}

export async function pollGoogleVideo(id: string): Promise<GoogleVideoTask> {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new Error("provider_task_id_invalid");
  const response = await googleFetch("/files/" + encodeURIComponent(id), {
    signal: AbortSignal.timeout(25_000),
  });
  const body = await response.json() as Record<string, unknown>;
  const state = String(body.state || "").toUpperCase();
  if (state === "FAILED") {
    return { id, status: "failed", progress: null, error: "GOOGLE_VIDEO_GENERATION_FAILED" };
  }
  if (state !== "ACTIVE") return { id, status: "running", progress: null };
  return { id, status: "succeeded", progress: 100, videoUrl: id };
}

export async function downloadGoogleVideo(fileId: string): Promise<{ bytes: Buffer; mime: string }> {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(fileId)) throw new Error("provider_task_id_invalid");
  const response = await googleFetch("/files/" + encodeURIComponent(fileId) + ":download?alt=media", {
    signal: AbortSignal.timeout(90_000),
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 100 * 1024 * 1024) throw new Error("provider_video_too_large");
  return { bytes, mime: response.headers.get("content-type")?.split(";")[0] || "video/mp4" };
}

export const GOOGLE_VIDEO_MODEL = MODEL;
