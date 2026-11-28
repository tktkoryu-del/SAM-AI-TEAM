import { videoGenerationApproved } from "./approval";

const API_BASE = "https://api.heygen.com";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const OUTPUT_HOSTS = ["heygen.ai"];
function apiKey(): string {
  const value = process.env.HEYGEN_API_KEY;
  if (!value) throw new Error("HEYGEN_NOT_CONFIGURED");
  return value;
}
function safeOutputUrl(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("provider_url_invalid"); }
  if (url.protocol !== "https:" || !OUTPUT_HOSTS.some(host => url.hostname === host || url.hostname.endsWith("." + host)) || url.username || url.password) {
    throw new Error("provider_url_not_allowed");
  }
  return url.toString();
}
async function request(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(API_BASE + path, {
    ...init,
    headers: { "x-api-key": apiKey(), "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(45_000),
  });
  if (response.status === 401 || response.status === 403) throw new Error("provider_auth_failed");
  if (response.status === 402) throw new Error("provider_billing_blocked");
  if (response.status === 429) throw new Error("provider_rate_limited");
  return response;
}
export interface HeygenTask { status: "queued" | "running" | "succeeded" | "failed"; progress: number | null; videoUrl?: string; error?: string }
export async function submitHeygenVideo(input: { prompt: string; duration: number; aspectRatio: string }, jobId: string): Promise<string> {
  if (!videoGenerationApproved()) throw new Error("VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL");
  if (input.duration < 5 || input.duration > 15) throw new Error("duration_not_supported");
  const response = await request("/v3/models/videos", {
    method: "POST",
    headers: { "Idempotency-Key": jobId },
    body: JSON.stringify({
      model: "heygen-video-1",
      mode: "text_to_video",
      prompt: input.prompt,
      duration: input.duration,
      resolution: "768p",
      aspect_ratio: input.aspectRatio,
    }),
  });
  if (!response.ok) throw new Error(response.status >= 500 ? "provider_submit_failed" : "provider_request_rejected");
  const body = await response.json() as Record<string, unknown>;
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : body;
  const videoId = typeof data.video_id === "string" ? data.video_id : typeof data.id === "string" ? data.id : "";
  if (!videoId) throw new Error("provider_invalid_response");
  return videoId;
}
export async function pollHeygenVideo(videoId: string): Promise<HeygenTask> {
  const response = await request("/v3/models/videos/" + encodeURIComponent(videoId), { method: "GET" });
  if (!response.ok) throw new Error(response.status >= 500 ? "provider_poll_failed" : "provider_request_rejected");
  const body = await response.json() as Record<string, unknown>;
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : body;
  const status = String(data.status || "").toLowerCase();
  if (["pending", "queued", "waiting"].includes(status)) return { status: "queued", progress: null };
  if (["processing", "running", "in_progress"].includes(status)) return { status: "running", progress: null };
  if (["failed", "error", "cancelled", "canceled"].includes(status)) return { status: "failed", progress: null, error: "provider_generation_failed" };
  if (["completed", "complete", "succeeded", "success"].includes(status)) {
    const url = typeof data.video_url === "string" ? data.video_url : "";
    if (!url) return { status: "failed", progress: null, error: "provider_output_missing" };
    return { status: "succeeded", progress: 100, videoUrl: safeOutputUrl(url) };
  }
  return { status: "running", progress: null };
}
export async function downloadHeygenVideo(url: string): Promise<{ bytes: Buffer; mime: string }> {
  const safe = safeOutputUrl(url);
  const response = await fetch(safe, { signal: AbortSignal.timeout(90_000), redirect: "error" });
  if (!response.ok) throw new Error("provider_video_download_failed");
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!mime.startsWith("video/")) throw new Error("provider_output_not_video");
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  return { bytes, mime };
}
export function heygenVideoReadiness(env: NodeJS.ProcessEnv = process.env) {
  return { configured: Boolean(env.HEYGEN_API_KEY), enabled: env.VIDEO_PROVIDER === "heygen" && videoGenerationApproved(), model: "heygen-video-1" };
}
