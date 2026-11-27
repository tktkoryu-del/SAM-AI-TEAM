import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../server/auth/require-user";
import { getPool } from "../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const result = await getPool().query(
      "SELECT available_credits, reserved_credits FROM wallets WHERE user_id = $1",
      [user.id],
    );
    const wallet = result.rows[0] || { available_credits: "0", reserved_credits: "0" };
    return res.status(200).json({ user: { id: user.id, email: user.email, role: user.role }, wallet: { availableCredits: String(wallet.available_credits), reservedCredits: String(wallet.reserved_credits) } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
