import type { VercelRequest, VercelResponse } from "@vercel/node";
import { randomUUID } from "node:crypto";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

const ALLOWED: Record<string, string> = {
  "video/mp4": "mp4",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 100 * 1024 * 1024;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const mime = typeof body.contentType === "string" ? body.contentType : "";
    const size = Number(body.size);
    if (!ALLOWED[mime] || !Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES) {
      return res.status(400).json({ error: "unsupported_file", allowedTypes: Object.keys(ALLOWED), maxBytes: MAX_BYTES });
    }
    const base = process.env.SUPABASE_URL?.replace(/\/$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.OBJECT_STORAGE_BUCKET;
    if (!base || !serviceKey || !bucket) return res.status(503).json({ error: "private_storage_not_configured" });
    const key = user.id + "/" + randomUUID() + "." + ALLOWED[mime];
    const response = await fetch(base + "/storage/v1/object/upload/sign/" + encodeURIComponent(bucket) + "/" + key.split("/").map(encodeURIComponent).join("/"), {
      method: "POST",
      headers: { Authorization: "Bearer " + serviceKey, apikey: serviceKey },
    });
    if (!response.ok) return res.status(502).json({ error: "storage_signing_failed" });
    const signed = await response.json() as { url?: string; signedURL?: string; token?: string };
    const signedUrl = signed.signedURL || signed.url;
    if (!signedUrl) return res.status(502).json({ error: "storage_signing_invalid_response" });
    const inserted = await getPool().query(
      "INSERT INTO assets (user_id, storage_key, mime_type, byte_size, visibility, upload_status) VALUES ($1,$2,$3,$4,'private','pending') RETURNING id",
      [user.id, bucket + "/" + key, mime, size],
    );
    const path = signedUrl.startsWith("http") ? signedUrl : base + (signedUrl.startsWith("/storage/v1/") ? signedUrl : "/storage/v1" + (signedUrl.startsWith("/") ? signedUrl : "/" + signedUrl));
    return res.status(201).json({ assetId: inserted.rows[0].id, uploadUrl: path, token: signed.token || null, storageKey: key, expiresInSeconds: 7200 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
