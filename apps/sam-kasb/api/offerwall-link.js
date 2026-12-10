import { createHmac } from "node:crypto";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const authorization = req.headers.authorization || "";
  if (!authorization.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });

  const publicKey = process.env.OFFERWALL_PUBLIC_KEY;
  const secretKey = process.env.OFFERWALL_SECRET_KEY;
  const dataApiUrl = process.env.VITE_NEON_DATA_API_URL;
  if (!publicKey || !secretKey || !dataApiUrl) {
    return res.status(503).json({ code: "OFFERWALL_NOT_CONFIGURED", error: "Offerwall provider is not configured" });
  }

  try {
    const profileResponse = await fetch(dataApiUrl.replace(/\\/$/, "") + "/profiles?select=id&limit=1", {
      headers: { Authorization: authorization, Accept: "application/json" },
      cache: "no-store",
    });
    if (!profileResponse.ok) return res.status(401).json({ error: "Invalid session" });
    const profiles = await profileResponse.json();
    const userId = profiles?.[0]?.id;
    if (!userId) return res.status(403).json({ error: "Profile not found" });

    const expires = String(Math.floor(Date.now() / 1000) + 3600);
    const message = "offerwall-user-v1\\n" + publicKey + "\\n" + userId + "\\n" + expires;
    const signature = createHmac("sha256", secretKey).update(message, "utf8").digest("hex");
    const signedUrl = "https://offerwall.me/offerwall/" + encodeURIComponent(publicKey) + "/" +
      encodeURIComponent(userId) + "?identityExpires=" + expires + "&identitySignature=" + signature;
    return res.status(200).json({ url: signedUrl, expires });
  } catch {
    return res.status(502).json({ error: "Offerwall service unavailable" });
  }
}
