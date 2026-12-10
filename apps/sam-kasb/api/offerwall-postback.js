import { createHash, timingSafeEqual } from "node:crypto";
import { Pool } from "@neondatabase/serverless";

function readPayload(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    const type = String(req.headers["content-type"] || "");
    if (type.includes("application/json")) {
      try { return JSON.parse(req.body); } catch { return {}; }
    }
    return Object.fromEntries(new URLSearchParams(req.body));
  }
  return req.query || {};
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") return res.status(405).send("method not allowed");

  const secret = process.env.OFFERWALL_SECRET_KEY;
  const databaseUrl = process.env.OFFERWALL_DATABASE_URL;
  if (!secret || !databaseUrl) return res.status(503).send("offerwall callback is not configured");

  const data = readPayload(req);
  const userId = String(data.subId || "");
  const transId = String(data.transId || "");
  const rewardRaw = String(data.reward || "");
  const signature = String(data.signature || "").toLowerCase();
  const status = Number(data.status);

  if (!/^[0-9a-f-]{36}$/i.test(userId) || !transId || transId.length > 180 ||
      !/^(?:0|[1-9][0-9]*)(?:\.0+)?$/.test(rewardRaw) ||
      !Number.isSafeInteger(Number(rewardRaw)) || Number(rewardRaw) < 1 ||
      ![1, 2].includes(status) || !/^[a-f0-9]{32}$/.test(signature)) {
    return res.status(400).send("invalid postback");
  }

  const expected = createHash("md5").update(userId + transId + rewardRaw + secret, "utf8").digest();
  const supplied = Buffer.from(signature, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return res.status(403).send("invalid signature");
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  try {
    const payload = JSON.stringify(data);
    const result = await pool.query(
      "SELECT public.sam_offerwall_apply_postback($1,$2::uuid,$3::bigint,$4::integer,$5,$6,$7::jsonb) AS result",
      [transId, userId, Number(rewardRaw), status, String(data.offer_name || ""), String(data.offer_type || ""), payload]
    );
    if (!result.rows?.[0]?.result) return res.status(500).send("postback processing failed");
    return res.status(200).send("ok");
  } catch {
    return res.status(500).send("postback processing failed");
  } finally {
    await pool.end().catch(() => {});
  }
}
