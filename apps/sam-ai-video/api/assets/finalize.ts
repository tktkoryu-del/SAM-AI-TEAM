import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

const MAX_BYTES = 100 * 1024 * 1024;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const assetId = typeof req.body?.assetId === "string" ? req.body.assetId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) {
      return res.status(400).json({ error: "invalid_asset_id" });
    }
    const pool = getPool();
    const result = await pool.query(
      "SELECT id,storage_key,mime_type,byte_size,upload_status FROM assets WHERE id=$1 AND user_id=$2",
      [assetId,user.id],
    );
    const asset = result.rows[0];
    if (!asset) return res.status(404).json({ error: "asset_not_found" });
    if (asset.upload_status === "ready") return res.status(200).json({ assetId, status: "ready", replayed: true });
    if (asset.upload_status !== "pending") return res.status(409).json({ error: "asset_not_pending" });

    const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.OBJECT_STORAGE_BUCKET;
    if (!base || !serviceKey || !bucket) return res.status(503).json({ error: "private_storage_not_configured" });
    const prefix = bucket + "/";
    if (typeof asset.storage_key !== "string" || !asset.storage_key.startsWith(prefix)) {
      return res.status(500).json({ error: "asset_storage_key_invalid" });
    }
    const key = asset.storage_key.slice(prefix.length);
    const objectUrl = base + "/storage/v1/object/info/" + encodeURIComponent(bucket) + "/" + key.split("/").map(encodeURIComponent).join("/");
    const head = await fetch(objectUrl, { method: "HEAD", headers: { Authorization: "Bearer " + serviceKey, apikey: serviceKey } });
    if (!head.ok) {
      if (head.status === 404) return res.status(409).json({ error: "upload_not_found" });
      return res.status(502).json({ error: "storage_verification_failed" });
    }
    const actualSize = Number(head.headers.get("content-length"));
    const actualMime = (head.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!Number.isSafeInteger(actualSize) || actualSize < 1 || actualSize > MAX_BYTES ||
        actualSize !== Number(asset.byte_size) || actualMime !== String(asset.mime_type).toLowerCase()) {
      await fetch(base + "/storage/v1/object/" + encodeURIComponent(bucket) + "/" + key.split("/").map(encodeURIComponent).join("/"), {
        method: "DELETE", headers: { Authorization: "Bearer " + serviceKey, apikey: serviceKey },
      });
      await pool.query("UPDATE assets SET upload_status='failed' WHERE id=$1 AND user_id=$2 AND upload_status='pending'", [assetId,user.id]);
      return res.status(422).json({ error: "uploaded_file_metadata_mismatch" });
    }
    const updated = await pool.query(
      "UPDATE assets SET upload_status='ready' WHERE id=$1 AND user_id=$2 AND upload_status='pending' RETURNING id",
      [assetId,user.id],
    );
    if (!updated.rowCount) return res.status(409).json({ error: "asset_state_changed" });
    return res.status(200).json({ assetId, status: "ready", size: actualSize, contentType: actualMime });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
