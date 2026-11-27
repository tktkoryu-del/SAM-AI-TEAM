import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const id = typeof req.query.id === "string" ? req.query.id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return res.status(400).json({ error: "invalid_project_id" });
    if (req.method === "DELETE") {
      const result = await getPool().query("DELETE FROM user_projects WHERE id = $1 AND user_id = $2 RETURNING id", [id, user.id]);
      return result.rowCount ? res.status(200).json({ deleted: true }) : res.status(404).json({ error: "project_not_found" });
    }
    if (req.method === "PATCH") {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt || prompt.length > 2000) return res.status(400).json({ error: "invalid_prompt", maxLength: 2000 });
      const result = await getPool().query(
        "UPDATE user_projects SET prompt=$1, title=$2, updated_at=now() WHERE id=$3 AND user_id=$4 RETURNING id, title, prompt, aspect_ratio, duration_seconds, created_at, updated_at",
        [prompt, prompt.slice(0,64), id, user.id],
      );
      return result.rowCount ? res.status(200).json({ project: result.rows[0] }) : res.status(404).json({ error: "project_not_found" });
    }
    res.setHeader("Allow", "PATCH, DELETE");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
