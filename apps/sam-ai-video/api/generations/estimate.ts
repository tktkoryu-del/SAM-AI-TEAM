import type { VercelRequest, VercelResponse } from "@vercel/node";

const MAX_PROMPT_LENGTH = 2000;
const ALLOWED_DURATIONS = new Set([5, 8, 10]);
const ALLOWED_ASPECT_RATIOS = new Set(["16:9", "9:16", "1:1"]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const duration = Number(body.duration ?? 5);
  const aspectRatio = typeof body.aspectRatio === "string" ? body.aspectRatio : "16:9";

  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: "invalid_prompt", maxLength: MAX_PROMPT_LENGTH });
  }
  if (!ALLOWED_DURATIONS.has(duration) || !ALLOWED_ASPECT_RATIOS.has(aspectRatio)) {
    return res.status(400).json({ error: "unsupported_generation_options" });
  }

  // Do not invent a price or accept client-supplied credits. A provider rate card
  // must be configured and versioned server-side before estimates are returned.
  if (!process.env.VIDEO_PROVIDER || !process.env.VIDEO_PROVIDER_RATE_CARD_VERSION) {
    return res.status(503).json({
      error: "generation_provider_not_configured",
      message: "Video generation is not available yet. No credits were charged.",
    });
  }

  return res.status(501).json({
    error: "rate_card_adapter_pending",
    message: "Provider rate-card adapter must be implemented and verified before estimates are enabled.",
  });
}
