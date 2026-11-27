import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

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
    const result = await getPool().query(
      "SELECT storage_key FROM assets WHERE id=$1 AND user_id=$2 AND upload_status='ready' AND visibility='private'",
      [assetId,user.id],
    );
    const asset = result.rows[0];
    if (!asset) return res.status(404).json({ error: "asset_not_found" });
    const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.OBJECT_STORAGE_BUCKET;
    if (!base || !serviceKey || !bucket) return res.status(503).json({ error: "private_storage_not_configured" });
    const prefix = bucket + "/";
    if (typeof asset.storage_key !== "string" || !asset.storage_key.startsWith(prefix)) return res.status(500).json({ error: "asset_storage_key_invalid" });
    const key = asset.storage_key.slice(prefix.length);
    const signedResponse = await fetch(base + "/storage/v1/object/sign/" + encodeURIComponent(bucket) + "/" + key.split("/").map(encodeURIComponent).join("/"), {
      method: "POST",
      headers: { Authorization: "Bearer " + serviceKey, apikey: serviceKey, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 300 }),
    });
    if (!signedResponse.ok) return res.status(502).json({ error: "storage_signing_failed" });
    const signed = await signedResponse.json() as { signedURL?: string; signedUrl?: string };
    const url = signed.signedURL || signed.signedUrl;
    if (!url) return res.status(502).json({ error: "storage_signing_invalid_response" });
    return res.status(200).json({ assetId, url: url.startsWith("http") ? url : base + (url.startsWith("/storage/v1/") ? url : "/storage/v1" + (url.startsWith("/") ? url : "/" + url)), expiresInSeconds: 300 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
