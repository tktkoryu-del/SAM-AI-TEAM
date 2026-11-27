import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method === "GET") {
      const { getPool } = await import("../../server/db");
      const rows = await getPool().query("SELECT id, prompt, duration_seconds, aspect_ratio, status, failure_code, output_asset_id, created_at, completed_at FROM generation_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50", [user.id]);
      return res.status(200).json({ jobs: rows.rows });
    }
    // Fail closed until provider access, pricing, durable queue, and refund logic are verified.
    return res.status(503).json({
      error: "generation_unavailable",
      message: "Video generation is not enabled yet. No credits were charged.",
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({
      error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error",
    });
  }
}
