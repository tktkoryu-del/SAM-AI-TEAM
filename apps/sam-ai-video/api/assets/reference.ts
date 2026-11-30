import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../../server/db";
import { verifyReferenceImageToken } from "../../server/generation/reference";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  try {
    const id = typeof req.query.id === "string" ? req.query.id : "";
    const expires = typeof req.query.expires === "string" ? req.query.expires : "";
    const supplied = typeof req.query.signature === "string" ? req.query.signature : "";
    if (!verifyReferenceImageToken(id, expires, supplied)) {
      return res.status(403).json({ error: "reference_link_expired_or_invalid" });
    }
    const result = await getPool().query(
      "SELECT mime_type, content_bytes, byte_size FROM assets WHERE id=$1 AND visibility='private' AND upload_status='ready'",
      [id],
    );
    const asset = result.rows[0];
    if (!asset?.content_bytes || !["image/jpeg", "image/png", "image/webp"].includes(String(asset.mime_type))) {
      return res.status(404).json({ error: "reference_image_not_found" });
    }
    if (Number(asset.byte_size) > 8 * 1024 * 1024) return res.status(413).json({ error: "reference_image_too_large" });
    res.setHeader("Content-Type", String(asset.mime_type));
    res.setHeader("Content-Length", asset.content_bytes.length);
    res.setHeader("Content-Disposition", "inline; filename=reference-image");
    return res.status(200).send(asset.content_bytes);
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    console.error("[REFERENCE_IMAGE] delivery failed", { code });
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({
      error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error",
    });
  }
}
