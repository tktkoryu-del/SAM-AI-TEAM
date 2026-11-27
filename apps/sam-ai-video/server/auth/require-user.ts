import type { VercelRequest, VercelResponse } from "@vercel/node";
import { resolveAppUser } from "../db";
import { verifyRequestIdentity } from "./contracts";
import { supabaseTokenVerifier } from "./supabase";

export async function requireUser(req: VercelRequest, res: VercelResponse) {
  const verified = await verifyRequestIdentity(
    req.headers.authorization,
    supabaseTokenVerifier,
    process.env.AUTH_AUDIENCE || "authenticated",
  );
  if (!verified.ok) {
    res.status(verified.status).json({ error: verified.code });
    return null;
  }
  const user = await resolveAppUser(verified.identity.subject, verified.identity.email);
  if (user.status !== "active") {
    res.status(403).json({ error: "account_unavailable" });
    return null;
  }
  return user;
}
