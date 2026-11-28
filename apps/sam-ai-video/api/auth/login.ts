import type { VercelRequest, VercelResponse } from "@vercel/node";
import { authenticateLocalAccount, issueLocalToken } from "../../server/auth/local";
import { consumeRateLimit } from "../../server/auth/rate-limit";
import { getTrustedClientIp } from "../../server/auth/client-ip";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  try {
    if (process.env.AUTH_MODE !== "local" || !process.env.AUTH_JWT_SECRET) {
      return res.status(503).json({ error: "local_auth_not_configured" });
    }

    const ip = getTrustedClientIp(req.headers, req.socket?.remoteAddress);
    if (!(await consumeRateLimit("login:ip:" + ip, 10, 15 * 60_000))) {
      return res.status(429).json({ error: "too_many_attempts" });
    }

    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail && normalizedEmail.length <= 254 &&
        !(await consumeRateLimit("login:email:" + normalizedEmail, 20, 15 * 60_000))) {
      return res.status(429).json({ error: "too_many_attempts" });
    }
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const user = await authenticateLocalAccount(email, password);
    return res.status(200).json({
      user: { id: user.id, email: user.email, emailVerified: false },
      accessToken: await issueLocalToken(user),
      expiresIn: 28800,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    if (code === "invalid_credentials") return res.status(401).json({ error: code });
    return res.status(500).json({ error: "internal_error" });
  }
}
