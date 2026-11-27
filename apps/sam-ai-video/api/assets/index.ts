import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const result = await getPool().query(
      "SELECT id, mime_type, byte_size, visibility, created_at FROM assets WHERE user_id=$1 AND upload_status='ready' ORDER BY created_at DESC LIMIT 100",
      [user.id],
    );
    return res.status(200).json({ assets: result.rows });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
