import { GoogleAuth } from "google-auth-library";

const MODEL = process.env.GOOGLE_VIDEO_MODEL || "gemini-omni-1.2-flash";
const LOCATION = process.env.GOOGLE_VIDEO_LOCATION || "global";
const API_BASE = "https://aiplatform.googleapis.com/v1beta1";
const MAX_INTERACTION_RESPONSE_BYTES = 150 * 1024 * 1024;

export interface GoogleVideoTask {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  videoUrl?: string;
  error?: string;
  inlineData?: string;
}

function credentialsJson(): Record<string, unknown> | undefined {
  const raw = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (!raw) return undefined;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return value && typeof value === "object" ? value : undefined;
  } catch {
    throw new Error("GOOGLE_CREDENTIALS_JSON_INVALID");
  }
}

function projectId(): string {
  try {
    const credentials = credentialsJson();
    const value = process.env.GOOGLE_CLOUD_PROJECT || credentials?.project_id;
    return typeof value === "string" && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(value)
      ? value
      : "";
  } catch {
    return "";
  }
}

function isEnabled(): boolean {
  return process.env.GOOGLE_VIDEO_ENABLED === "true" &&
    process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true";
}

export function googleVideoReadiness() {
  let hasCredentials = false;
  try {
    hasCredentials = Boolean(credentialsJson() || process.env.GOOGLE_APPLICATION_CREDENTIALS);
  } catch {
    hasCredentials = false;
  }
  const hasProject = Boolean(projectId());
  return {
    configured: hasCredentials && hasProject,
    enabled: isEnabled() && hasCredentials && hasProject,
    model: MODEL,
    projectConfigured: hasProject,
    credentialsConfigured: hasCredentials,
    requiresBillingApproval: true,
  };
}

async function accessToken(): Promise<string> {
  const credentials = credentialsJson();
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || undefined;
  if (!credentials && !keyFile) throw new Error("GOOGLE_VIDEO_NOT_CONFIGURED");
  const auth = new GoogleAuth({
    ...(credentials ? { credentials: credentials as never } : { keyFile }),
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error("GOOGLE_AUTH_OR_PERMISSION_FAILED");
  return token.token;
}

async function readInteractionJson(response: Response): Promise<Record<string, unknown>> {
  if (!response.body) throw new Error("provider_response_invalid");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      let part: ReadableStreamReadResult<Uint8Array>;
      try {
        part = await reader.read();
      } catch {
        throw new Error("provider_temporary_unavailable");
      }
      if (part.done) break;
      total += part.value.byteLength;
      if (total > MAX_INTERACTION_RESPONSE_BYTES) {
        void reader.cancel().catch(() => undefined);
        throw new Error("provider_video_too_large");
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("provider_response_invalid");
    return parsed;
  } catch (error) {
    if (error instanceof Error && error.message === "provider_response_invalid") throw error;
    throw new Error("provider_response_invalid");
  }
}

async function googleFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  let response: Response;
  try {
    response = await fetch(API_BASE + path, {
      ...init,
      headers: {
        Authorization: "Bearer " + token,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
      signal: init.signal || AbortSignal.timeout(150_000),
    });
  } catch {
    // Network failures and request timeouts are retryable; don't fail a running video job.
    throw new Error("provider_temporary_unavailable");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("GOOGLE_AUTH_OR_PERMISSION_FAILED");
    if (response.status === 429) throw new Error("provider_rate_limited");
    if (response.status === 402) throw new Error("provider_billing_blocked");
    if (response.status === 408 || response.status >= 500) throw new Error("provider_temporary_unavailable");
    throw new Error("GOOGLE_VIDEO_REQUEST_FAILED");
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_INTERACTION_RESPONSE_BYTES) {
    throw new Error("provider_video_too_large");
  }
  return response;
}

function interactionPath(id?: string): string {
  const project = projectId();
  if (!project) throw new Error("GOOGLE_VIDEO_NOT_CONFIGURED");
  const base = "/projects/" + encodeURIComponent(project) + "/locations/" +
    encodeURIComponent(LOCATION) + "/interactions";
  return id ? base + "/" + encodeURIComponent(id) : base;
}

export async function submitGoogleVideo(input: {
  prompt: string;
  duration: number;
  aspectRatio: string;
}): Promise<string> {
  if (!isEnabled()) throw new Error("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
  if (![5, 8, 10].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");

  const response = await googleFetch(interactionPath(), {
    method: "POST",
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
        duration: input.duration + "s",
      }],
    }),
  });
  const body = await readInteractionJson(response);
  const id = typeof body.id === "string" ? body.id : "";
  if (!id || !/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new Error("GOOGLE_VIDEO_TASK_ID_MISSING");
  return id;
}

export async function pollGoogleVideo(id: string): Promise<GoogleVideoTask> {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new Error("provider_task_id_invalid");
  const response = await googleFetch(interactionPath(id), {
    signal: AbortSignal.timeout(25_000),
  });
  const body = await readInteractionJson(response);
  const state = String(body.status || "").toLowerCase();
  if (state === "failed" || state === "cancelled") {
    return { id, status: "failed", progress: null, error: "GOOGLE_VIDEO_GENERATION_FAILED" };
  }
  if (state !== "completed") return { id, status: "running", progress: null };

  const steps = Array.isArray(body.steps) ? body.steps as Array<Record<string, unknown>> : [];
  for (const step of steps) {
    if (step.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const item of step.content as Array<Record<string, unknown>>) {
      if (item.type !== "video") continue;
      if (typeof item.data === "string" && item.data.length > 0) {
        return { id, status: "succeeded", progress: 100, inlineData: item.data };
      }
      if (typeof item.uri === "string" && item.uri.startsWith("gs://")) {
        return { id, status: "failed", progress: null, error: "GOOGLE_GCS_DELIVERY_NOT_CONFIGURED" };
      }
    }
  }
  return { id, status: "failed", progress: null, error: "GOOGLE_VIDEO_OUTPUT_MISSING" };
}

export async function downloadGoogleVideo(encodedVideo: string): Promise<{ bytes: Buffer; mime: string }> {
  if (!encodedVideo || encodedVideo.length > 140 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedVideo)) {
    throw new Error("provider_video_payload_invalid");
  }
  const bytes = Buffer.from(encodedVideo, "base64");
  if (bytes.toString("base64") !== encodedVideo) throw new Error("provider_video_payload_invalid");
  if (!bytes.length || bytes.length > 100 * 1024 * 1024) throw new Error("provider_video_too_large");
  return { bytes, mime: "video/mp4" };
}

export const GOOGLE_VIDEO_MODEL = MODEL;
