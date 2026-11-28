import { videoGenerationApproved } from "./approval";

const BASE = "https://api.kie.ai/api/v1";
const MODEL = "bytedance/seedance-2-mini";
const OUTPUT_HOSTS = ["tempfile.aiquickdraw.com", "cdn.kie.ai", "kie.ai"];
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function apiKey(): string {
  const value = process.env.KIE_API_KEY;
  if (!value) throw new Error("VIDEO_PROVIDER_NOT_CONFIGURED");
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

export interface KieTask {
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  videoUrl?: string;
  error?: string;
}

export function kieVideoReadiness(env: NodeJS.ProcessEnv = process.env) {
  const configured = Boolean(env.KIE_API_KEY);
  const freeTrialOnly = env.KIE_FREE_TRIAL_ONLY === "true";
  const paidApproved = env.KIE_VIDEO_ENABLED === "true" &&
    env.KIE_VIDEO_BILLING_APPROVED === "true" &&
    env.VIDEO_GENERATION_ENABLED === "true" &&
    env.VIDEO_GENERATION_BILLING_APPROVED === "true";
  const enabled = configured && (freeTrialOnly || paidApproved);
  return { configured, enabled, freeTrialOnly, model: MODEL };
}

export async function submitKieVideo(input: { prompt: string; duration: number; aspectRatio: string }): Promise<string> {
  const readiness = kieVideoReadiness();
  if (!readiness.enabled || (!readiness.freeTrialOnly && !videoGenerationApproved())) throw new Error("VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL");
  if (readiness.freeTrialOnly && input.duration !== 5) throw new Error("free_trial_duration_limited");
  if (![4, 5, 6, 8, 10].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16", "1:1"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");

  const response = await fetch(BASE + "/jobs/createTask", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey(), "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      input: {
        prompt: input.prompt,
        resolution: readiness.freeTrialOnly ? "480p" : process.env.KIE_VIDEO_RESOLUTION === "720p" ? "720p" : "480p",
        aspect_ratio: input.aspectRatio,
        duration: input.duration,
        generate_audio: true,
        nsfw_checker: true,
        web_search: false
      }
    }),
    signal: AbortSignal.timeout(30_000)
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("provider_auth_failed");
    if (response.status === 402) throw new Error("provider_billing_blocked");
    if (response.status === 429) throw new Error("provider_rate_limited");
    throw new Error("provider_submit_failed");
  }

  const body = await response.json() as { code?: number; msg?: string; data?: { taskId?: string } };
  if (body.code !== 200) {
    if (body.code === 401) throw new Error("provider_auth_failed");
    if (body.code === 402) throw new Error("provider_billing_blocked");
    if (body.code === 429) throw new Error("provider_rate_limited");
    throw new Error("provider_submit_failed");
  }
  const taskId = body.data?.taskId;
  if (typeof taskId !== "string" || !taskId || taskId.length > 256) throw new Error("provider_invalid_response");
  return taskId;
}

export async function pollKieVideo(taskId: string): Promise<KieTask> {
  if (!taskId || taskId.length > 256) throw new Error("provider_task_invalid");
  const response = await fetch(BASE + "/jobs/recordInfo?taskId=" + encodeURIComponent(taskId), {
    headers: { Authorization: "Bearer " + apiKey() },
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("provider_auth_failed");
    if (response.status === 429) throw new Error("provider_rate_limited");
    throw new Error("provider_poll_failed");
  }
  const body = await response.json() as {
    code?: number;
    data?: { state?: string; progress?: number; resultJson?: string; failCode?: string; failMsg?: string };
  };
  if (body.code !== 200 || !body.data) throw new Error("provider_poll_failed");
  const state = String(body.data.state || "").toLowerCase();
  if (state === "waiting" || state === "queuing") return { status: "queued", progress: body.data.progress ?? null };
  if (state === "generating") return { status: "running", progress: body.data.progress ?? null };
  if (state === "fail") return { status: "failed", progress: 100, error: "provider_generation_failed" };
  if (state !== "success") return { status: "running", progress: body.data.progress ?? null };

  let result: { resultUrls?: string[] } = {};
  try { result = JSON.parse(body.data.resultJson || "{}") as { resultUrls?: string[] }; } catch { throw new Error("provider_result_invalid"); }
  const videoUrl = Array.isArray(result.resultUrls) ? result.resultUrls.find(url => typeof url === "string" && url.length > 0) : undefined;
  if (!videoUrl) return { status: "failed", progress: 100, error: "provider_output_missing" };
  return { status: "succeeded", progress: 100, videoUrl: safeOutputUrl(videoUrl) };
}

export async function downloadKieVideo(value: string): Promise<{ bytes: Buffer; mime: string }> {
  const url = safeOutputUrl(value);
  const response = await fetch(url, { signal: AbortSignal.timeout(90_000), redirect: "error" });
  if (!response.ok) throw new Error("provider_video_download_failed");
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!mime.startsWith("video/")) throw new Error("provider_output_not_video");
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  return { bytes, mime };
}

export const KIE_VIDEO_MODEL = MODEL;
