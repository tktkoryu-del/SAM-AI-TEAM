import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (req.method === "GET") {
      const result = await getPool().query(
        "SELECT id, title, prompt, aspect_ratio, duration_seconds, quality_preset, feature_settings, created_at, updated_at FROM user_projects WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100",
        [user.id],
      );
      return res.status(200).json({ projects: result.rows });
    }
    if (req.method === "POST") {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 80) : prompt.slice(0, 64);
      const aspect = typeof body.aspectRatio === "string" ? body.aspectRatio : "16:9";
      const duration = Number(body.durationSeconds ?? 5);
      const quality = body.qualityPreset === "high" ? "high" : "standard";
      const supplied = body.featureSettings && typeof body.featureSettings === "object" ? body.featureSettings : {};
      const features = { lipSync: supplied.lipSync !== false, captions: supplied.captions !== false, music: supplied.music === true, effects: supplied.effects === true };
      if (!prompt || prompt.length > 2000) return res.status(400).json({ error: "invalid_prompt", maxLength: 2000 });
      if (!["16:9", "9:16", "1:1"].includes(aspect) || ![5, 8, 10, 30].includes(duration)) return res.status(400).json({ error: "invalid_project_settings" });
      const result = await getPool().query(
        "INSERT INTO user_projects (user_id, title, prompt, aspect_ratio, duration_seconds, quality_preset, feature_settings) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, title, prompt, aspect_ratio, duration_seconds, quality_preset, feature_settings, created_at, updated_at",
        [user.id, title || "مشروع جديد", prompt, aspect, duration, quality, JSON.stringify(features)],
      );
      return res.status(201).json({ project: result.rows[0] });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
