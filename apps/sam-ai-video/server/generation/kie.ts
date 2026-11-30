const API_BASE = "https://api.kie.ai/api/v1/jobs";
const MODEL = process.env.KIE_VIDEO_MODEL || "pixverse-v6/text-to-video";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function normalizeApiKey(raw: string | undefined): string {
  let value = raw?.trim() || "";
  if (!value) return "";
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim();
  }
  if (value.slice(0, 7).toLowerCase() === "bearer ") value = value.slice(7).trim();
  return Array.from(value)
    .filter(character => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("")
    .replace(/^\uFEFF|\uFEFF$/g, "")
    .trim();
}

function apiKeys(): string[] {
  // SAM_AI_VIDEO is a legacy KIE key name used by earlier deployments.
  // Try it only as a fallback; never log or expose either secret.
  const candidates = [normalizeApiKey(process.env.KIE_API_KEY), normalizeApiKey(process.env.SAM_AI_VIDEO)];
  const unique = [...new Set(candidates.filter(Boolean))];
  if (!unique.length) throw new Error("KIE_NOT_CONFIGURED");
  return unique;
}

async function fetchWithKieKey(url: string | URL, init: RequestInit, keys = apiKeys()): Promise<Response> {
  let response: Response | undefined;
  for (let index = 0; index < keys.length; index++) {
    response = await fetch(url, {
      ...init,
      headers: { ...(init.headers || {}), Authorization: "Bearer " + keys[index] },
    });
    let unauthorized = response.status === 401;
    if (!unauthorized && response.ok) {
      const body = await response.clone().json().catch(() => null) as Record<string, unknown> | null;
      unauthorized = Number(body?.code) === 401;
    }
    if (!unauthorized || index === keys.length - 1) return response;
  }
  if (!response) throw new Error("KIE_NOT_CONFIGURED");
  return response;
}

async function kieRequest(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  // Validate configuration before entering the network-error handler so local
  // header/configuration faults are not mislabeled as upstream outages.
  const keys = apiKeys();
  const endpoint = API_BASE + path;
  let response: Response;
  const startedAt = Date.now();
  try {
    response = await fetchWithKieKey(endpoint, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
      signal: init.signal || AbortSignal.timeout(60_000),
    }, keys);
  } catch (error) {
    const err = error instanceof Error ? error as Error & { cause?: unknown } : null;
    const cause = err?.cause && typeof err.cause === "object" ? err.cause as { code?: unknown; name?: unknown; message?: unknown } : null;
    const safeMessage = (value: unknown) => typeof value === "string"
      ? value.replace(/[\r\n\x00-\x1f]/g, " ").slice(0, 240)
      : undefined;
    // Include the actual sanitized exception string: Node/Undici may expose
    // useful TypeError details without providing an Error.cause.
    console.error("[KIE] transport failure", {
      errorName: err?.name || typeof error,
      errorMessage: safeMessage(String(error)),
      errorType: typeof error,
      causeCode: typeof cause?.code === "string" ? cause.code : undefined,
      causeName: typeof cause?.name === "string" ? cause.name : undefined,
      causeMessage: safeMessage(cause?.message),
      elapsedMs: Date.now() - startedAt,
      endpoint: path.split("?")[0],
    });
    throw new Error(err?.name === "TimeoutError" || err?.name === "AbortError" ? "KIE_TIMEOUT" : "KIE_TEMPORARY_UNAVAILABLE");
  }
  if (!response.ok) {
    console.warn("[KIE] http response rejected", { status: response.status, retryAfter: response.headers.get("retry-after") || undefined, elapsedMs: Date.now() - startedAt, endpoint: path.split("?")[0] });
    if (response.status === 401 || response.status === 403) throw new Error("KIE_AUTH_FAILED");
    if (response.status === 402) throw new Error("KIE_INSUFFICIENT_CREDITS");
    if (response.status === 429) throw new Error("KIE_RATE_LIMITED");
    throw new Error("KIE_REQUEST_FAILED");
  }
  const body = await response.json() as Record<string, unknown>;
  if (Number(body.code) !== 200) {
    const code = Number(body.code);
    console.warn("[KIE] api response rejected", { code: Number.isFinite(code) ? code : "unknown", elapsedMs: Date.now() - startedAt, endpoint: path.split("?")[0] });
    if (code === 401) throw new Error("KIE_AUTH_FAILED");
    if (code === 402) throw new Error("KIE_INSUFFICIENT_CREDITS");
    if (code === 429) throw new Error("KIE_RATE_LIMITED");
    throw new Error("KIE_TASK_REJECTED");
  }
  return body;
}

async function uploadKieReferenceImage(bytes: Buffer, mime: string): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) throw new Error("reference_image_type_unsupported");
  if (!bytes.length || bytes.length > 8 * 1024 * 1024) throw new Error("reference_image_too_large");
  const response = await fetchWithKieKey("https://kieai.redpandaai.co/api/file-base64-upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      base64Data: "data:" + mime + ";base64," + bytes.toString("base64"),
      uploadPath: "images/sam-ai-video",
      fileName: "reference-" + Date.now() + (mime === "image/png" ? ".png" : mime === "image/webp" ? ".webp" : ".jpg"),
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(response.status === 401 ? "KIE_AUTH_FAILED" : "KIE_IMAGE_UPLOAD_FAILED");
  const body = await response.json() as Record<string, unknown>;
  if (Number(body.code) !== 200) {
    const code = Number(body.code);
    if (code === 401) throw new Error("KIE_AUTH_FAILED");
    throw new Error("KIE_IMAGE_UPLOAD_FAILED");
  }
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : {};
  const imageUrl = typeof data.downloadUrl === "string" ? data.downloadUrl : "";
  let parsed: URL;
  try { parsed = new URL(imageUrl); } catch { throw new Error("KIE_IMAGE_UPLOAD_FAILED"); }
  if (parsed.protocol !== "https:" || parsed.hostname !== "tempfile.redpandaai.co") throw new Error("KIE_IMAGE_UPLOAD_FAILED");
  return parsed.toString();
}

export interface KieVideoTask {
  status: "queued" | "running" | "succeeded" | "failed";
  progress: number | null;
  videoUrl?: string;
  error?: string;
}

export async function checkKieCredentials(): Promise<boolean> {
  try {
    const response = await fetchWithKieKey("https://api.kie.ai/api/v1/chat/credit", {
      method: "GET",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return false;
    const body = await response.json() as Record<string, unknown>;
    return Number(body.code) === 200;
  } catch {
    return false;
  }
}

export function kieVideoReadiness() {
  return {
    configured: Boolean(process.env.KIE_API_KEY),
    enabled: process.env.KIE_VIDEO_ENABLED === "true",
    model: MODEL,
    requiresBillingApproval: true,
  };
}

export async function submitKieVideo(input: {
  prompt: string;
  duration: number;
  aspectRatio: string;
  referenceImage?: { bytes: Buffer; mime: string };
}): Promise<string> {
  if (process.env.KIE_VIDEO_ENABLED !== "true") throw new Error("KIE_VIDEO_DISABLED");
  if (![5, 8, 10].includes(input.duration)) throw new Error("duration_not_supported");
  if (!["16:9", "9:16", "1:1"].includes(input.aspectRatio)) throw new Error("aspect_ratio_not_supported");
  const imageUrl = input.referenceImage
    ? await uploadKieReferenceImage(input.referenceImage.bytes, input.referenceImage.mime)
    : undefined;
  const body = await kieRequest("/createTask", {
    method: "POST",
    body: JSON.stringify({
      model: imageUrl ? "pixverse-v6/image-to-video" : MODEL,
      input: {
        prompt: input.prompt,
        ...(imageUrl ? { image_urls: [imageUrl] } : { aspect_ratio: input.aspectRatio }),
        duration: input.duration,
        quality: process.env.KIE_VIDEO_QUALITY || "720p",
        generate_audio_switch: false,
        generate_multi_clip_switch: false,
      },
    }),
  });
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : {};
  const taskId = typeof data.taskId === "string" ? data.taskId : "";
  if (!taskId || taskId.length > 256) throw new Error("KIE_TASK_ID_MISSING");
  console.info("[KIE] task accepted", { taskIdPresent: true, model: imageUrl ? "pixverse-v6/image-to-video" : MODEL, referenceImage: Boolean(imageUrl) });
  return taskId;
}

export async function pollKieVideo(taskId: string): Promise<KieVideoTask> {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(taskId)) throw new Error("provider_task_id_invalid");
  const body = await kieRequest("/recordInfo?taskId=" + encodeURIComponent(taskId), {
    signal: AbortSignal.timeout(25_000),
  });
  const data = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : {};
  const state = String(data.state || "").toLowerCase();
  console.info("[KIE] task polled", { state: state || "unknown", progress: Number.isFinite(Number(data.progress)) ? Number(data.progress) : undefined });
  if (state === "waiting" || state === "queuing") return { status: "queued", progress: Number.isFinite(Number(data.progress)) ? Number(data.progress) : null };
  if (state === "generating") return { status: "running", progress: Number.isFinite(Number(data.progress)) ? Number(data.progress) : null };
  if (state === "fail") return { status: "failed", progress: null, error: "KIE_GENERATION_FAILED" };
  if (state !== "success") return { status: "running", progress: null };

  let result: Record<string, unknown> = {};
  try {
    result = typeof data.resultJson === "string" ? JSON.parse(data.resultJson) as Record<string, unknown> : {};
  } catch {
    throw new Error("KIE_RESULT_INVALID");
  }
  const urls = Array.isArray(result.resultUrls) ? result.resultUrls : [];
  const first = urls.find((value): value is string => typeof value === "string" && value.length <= 4096);
  if (!first) return { status: "failed", progress: null, error: "KIE_OUTPUT_MISSING" };
  let url: URL;
  try { url = new URL(first); } catch { throw new Error("KIE_OUTPUT_URL_INVALID"); }
  if (url.protocol !== "https:" || url.username || url.password || ["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    throw new Error("KIE_OUTPUT_URL_INVALID");
  }
  return { status: "succeeded", progress: 100, videoUrl: url.toString() };
}

export async function downloadKieVideo(url: string): Promise<{ bytes: Buffer; mime: string }> {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error("KIE_OUTPUT_URL_INVALID"); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("KIE_OUTPUT_URL_INVALID");
  let response: Response;
  try { response = await fetch(parsed, { signal: AbortSignal.timeout(90_000), redirect: "error" }); }
  catch { throw new Error("KIE_VIDEO_DOWNLOAD_FAILED"); }
  if (!response.ok) throw new Error("KIE_VIDEO_DOWNLOAD_FAILED");
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (mime !== "video/mp4" && mime !== "video/webm" && mime !== "video/quicktime") throw new Error("KIE_OUTPUT_NOT_VIDEO");
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_VIDEO_BYTES) throw new Error("provider_video_too_large");
  return { bytes, mime };
}

export const KIE_VIDEO_MODEL = MODEL;
