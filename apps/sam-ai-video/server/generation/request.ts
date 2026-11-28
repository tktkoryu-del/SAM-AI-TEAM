export const MAX_GENERATION_PROMPT_LENGTH = 2000;
export const ALLOWED_GENERATION_DURATIONS = [4, 5, 6, 8, 10] as const;
export const ALLOWED_GENERATION_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;

export interface GenerationRequest {
  prompt: string;
  duration: (typeof ALLOWED_GENERATION_DURATIONS)[number];
  aspectRatio: (typeof ALLOWED_GENERATION_ASPECT_RATIOS)[number];
  imageAssetId?: string;
  audioUrl?: string;
}

export type GenerationRequestError = "invalid_prompt" | "unsupported_generation_options";
export type GenerationRequestResult =
  | { ok: true; value: GenerationRequest }
  | { ok: false; error: GenerationRequestError };

export function parseGenerationRequest(input: unknown): GenerationRequestResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "invalid_prompt" };
  }

  const body = input as Record<string, unknown>;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_GENERATION_PROMPT_LENGTH) {
    return { ok: false, error: "invalid_prompt" };
  }

  const imageAssetId = body.imageAssetId;
  const audioUrl = body.audioUrl;
  if (audioUrl !== undefined) {
    if (typeof audioUrl !== "string" || audioUrl.length > 2048) {
      return { ok: false, error: "unsupported_generation_options" };
    }
    try {
      const parsed = new URL(audioUrl);
      const allowed = ["fal.media", "fal.ai", "storage.googleapis.com"];
      if (parsed.protocol !== "https:" || !allowed.some(host => parsed.hostname === host || parsed.hostname.endsWith("." + host)) || parsed.username || parsed.password) {
        return { ok: false, error: "unsupported_generation_options" };
      }
    } catch {
      return { ok: false, error: "unsupported_generation_options" };
    }
  }
  if (imageAssetId !== undefined && (typeof imageAssetId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(imageAssetId))) {
    return { ok: false, error: "unsupported_generation_options" };
  }

  const duration = body.duration ?? body.durationSeconds ?? 5;
  const aspectRatio = body.aspectRatio === undefined ? "16:9" : body.aspectRatio;
  if (
    typeof duration !== "number" ||
    !ALLOWED_GENERATION_DURATIONS.includes(duration as GenerationRequest["duration"]) ||
    typeof aspectRatio !== "string" ||
    !ALLOWED_GENERATION_ASPECT_RATIOS.includes(aspectRatio as GenerationRequest["aspectRatio"])
  ) {
    return { ok: false, error: "unsupported_generation_options" };
  }

  return {
    ok: true,
    value: {
      prompt,
      duration: duration as GenerationRequest["duration"],
      aspectRatio: aspectRatio as GenerationRequest["aspectRatio"],
      ...(typeof imageAssetId === "string" ? { imageAssetId } : {}),
      ...(typeof audioUrl === "string" ? { audioUrl } : {}),
    },
  };
}
