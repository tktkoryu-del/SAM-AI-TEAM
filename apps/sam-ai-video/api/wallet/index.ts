import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const pool = getPool();
    const [wallet, ledger] = await Promise.all([
      pool.query("SELECT available_credits, reserved_credits FROM wallets WHERE user_id=$1", [user.id]),
      pool.query("SELECT id, entry_type, amount, note, created_at FROM credit_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50", [user.id]),
    ]);
    const balance = wallet.rows[0] || { available_credits: "0", reserved_credits: "0" };
    return res.status(200).json({
      wallet: { availableCredits: String(balance.available_credits), reservedCredits: String(balance.reserved_credits) },
      entries: ledger.rows.map(row => ({ id: row.id, type: row.entry_type, amount: String(row.amount), note: row.note, createdAt: row.created_at })),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
