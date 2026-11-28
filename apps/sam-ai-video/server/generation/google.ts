import { GoogleAuth } from "google-auth-library";

const MODEL = process.env.GOOGLE_VIDEO_MODEL || "veo-3.1-generate-001";
const LOCATION = process.env.GOOGLE_VIDEO_LOCATION || "us-central1";
const API_BASE = "https://" + LOCATION + "-aiplatform.googleapis.com/v1";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_JSON_BYTES = 150 * 1024 * 1024;

export interface GoogleVideoTask {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  inlineData?: string;
  error?: string;
}

function credentialsJson(): Record<string, unknown> | undefined {
  const raw = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  if (!raw) return undefined;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
  } catch {
    throw new Error("GOOGLE_CREDENTIALS_JSON_INVALID");
  }
}

function projectId(): string {
  try {
    const value = process.env.GOOGLE_CLOUD_PROJECT || credentialsJson()?.project_id;
    return typeof value === "string" && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(value) ? value : "";
  } catch {
    return "";
  }
}

function explicitlyApproved(): boolean {
  return process.env.GOOGLE_VIDEO_ENABLED === "true" &&
    process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true";
}

export function googleVideoReadiness() {
  let credentialsConfigured = false;
  try {
    credentialsConfigured = Boolean(credentialsJson() || process.env.GOOGLE_APPLICATION_CREDENTIALS);
  } catch {
    credentialsConfigured = false;
  }
  const projectConfigured = Boolean(projectId());
  return {
    configured: credentialsConfigured && projectConfigured,
    enabled: explicitlyApproved() && credentialsConfigured && projectConfigured,
    model: MODEL,
    location: LOCATION,
    projectConfigured,
    credentialsConfigured,
    billingApproved: process.env.GOOGLE_VIDEO_BILLING_APPROVED === "true",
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

async function googleFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Authorization: "Bearer " + token,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
      signal: init.signal || AbortSignal.timeout(150_000),
    });
  } catch {
    throw new Error(url.endsWith(":predictLongRunning") ? "provider_submission_outcome_unknown" : "provider_temporary_unavailable");
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("GOOGLE_AUTH_OR_PERMISSION_FAILED");
    if (response.status === 429) throw new Error("provider_rate_limited");
    if (response.status === 402) throw new Error("provider_billing_blocked");
    if (response.status === 408 || response.status >= 500) throw new Error("provider_temporary_unavailable");
    throw new Error("GOOGLE_VIDEO_REQUEST_FAILED");
  }
  const length = Number(response.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_JSON_BYTES) throw new Error("provider_video_too_large");
  return response;
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  if (!response.body) throw new Error("provider_response_invalid");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      let part: ReadableStreamReadResult<Uint8Array>;
      try { part = await reader.read(); }
      catch { throw new Error("provider_temporary_unavailable"); }
      if (part.done) break;
      total += part.value.byteLength;
      if (total > MAX_JSON_BYTES) {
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
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new Error("provider_response_invalid");
  }
}

function modelResource(): string {
  const project = projectId();
  if (!project) throw new Error("GOOGLE_VIDEO_NOT_CONFIGURED");
  return "projects/" + encodeURIComponent(project) +
    "/locations/" + encodeURIComponent(LOCATION) +
    "/publishers/google/models/" + encodeURIComponent(MODEL);
}

function modelUrl(): string {
  return API_BASE + "/" + modelResource();
}

export async function submitGoogleVideo(input: {
  prompt: string;
  duration: number;
  aspectRatio: string;
}): Promise<string> {
  if (!explicitlyApproved()) throw new Error("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
  if (MODEL !== "veo-3.1-generate-001" && MODEL !== "veo-3.1-fast-generate-001") {
    throw new Error("GOOGLE_VIDEO_MODEL_UNSUPPORTED");
  }
  if (![4, 6, 8].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");
  const response = await googleFetch(modelUrl() + ":predictLongRunning", {
    method: "POST",
    body: JSON.stringify({
      instances: [{ prompt: input.prompt }],
      parameters: {
        aspectRatio: input.aspectRatio,
        durationSeconds: input.duration,
        sampleCount: 1,
        resolution: "720p",
      },
    }),
  });
  const body = await readJson(response);
  const operation = typeof body.name === "string" ? body.name : "";
  const expectedPrefix = modelResource() + "/operations/";
  if (!operation.startsWith(expectedPrefix) || operation.length > 2048) {
    throw new Error("GOOGLE_VIDEO_TASK_ID_MISSING");
  }
  return operation;
}

export async function pollGoogleVideo(operationName: string): Promise<GoogleVideoTask> {
  const expectedPrefix = modelResource() + "/operations/";
  if (!operationName.startsWith(expectedPrefix) || operationName.length > 2048) {
    throw new Error("provider_task_id_invalid");
  }
  const response = await googleFetch(modelUrl() + ":fetchPredictOperation", {
    method: "POST",
    body: JSON.stringify({ operationName }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await readJson(response);
  if (body.done !== true) return { id: operationName, status: "running", progress: null };
  if (body.error) return { id: operationName, status: "failed", progress: null, error: "GOOGLE_VIDEO_GENERATION_FAILED" };
  const result = body.response && typeof body.response === "object"
    ? body.response as Record<string, unknown> : {};
  const videos = Array.isArray(result.videos) ? result.videos as Array<Record<string, unknown>> : [];
  const first = videos[0];
  const encoded = typeof first?.bytesBase64Encoded === "string" ? first.bytesBase64Encoded : "";
  if (!encoded) {
    if (typeof first?.gcsUri === "string") {
      return { id: operationName, status: "failed", progress: null, error: "GOOGLE_GCS_DELIVERY_NOT_CONFIGURED" };
    }
    return { id: operationName, status: "failed", progress: null, error: "GOOGLE_VIDEO_OUTPUT_MISSING" };
  }
  return { id: operationName, status: "succeeded", progress: 100, inlineData: encoded };
}

export async function downloadGoogleVideo(encodedVideo: string): Promise<{ bytes: Buffer; mime: string }> {
  if (!encodedVideo || encodedVideo.length > 140 * 1024 * 1024 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedVideo)) {
    throw new Error("provider_video_payload_invalid");
  }
  const bytes = Buffer.from(encodedVideo, "base64");
  if (bytes.toString("base64") !== encodedVideo) throw new Error("provider_video_payload_invalid");
  if (!bytes.length || bytes.length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  return { bytes, mime: "video/mp4" };
}

export const GOOGLE_VIDEO_MODEL = MODEL;
