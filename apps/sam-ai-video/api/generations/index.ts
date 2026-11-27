import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  const user = await requireUser(req, res);
  if (!user) return;
  // Deliberately fail closed: no provider adapter, rate card, durable queue, or refund path is active.
  return res.status(503).json({
    error: "generation_unavailable",
    message: "Video generation is not enabled until provider access, pricing, queueing, and credit safeguards are verified.",
  });
}
