import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { MAX_GENERATION_PROMPT_LENGTH, parseGenerationRequest } from "../../server/generation/request";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const parsed = parseGenerationRequest(req.body);
    if (!parsed.ok) {
      return res.status(400).json({
        error: parsed.error,
        ...(parsed.error === "invalid_prompt" ? { maxLength: MAX_GENERATION_PROMPT_LENGTH } : {}),
      });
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
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({
      error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error",
    });
  }
}
