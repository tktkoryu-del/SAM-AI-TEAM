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
      "SELECT entry_type, amount, created_at FROM credit_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 25",
      [user.id],
    );
    return res.status(200).json({ entries: result.rows.map(row => ({
      type: row.entry_type,
      amount: String(row.amount),
      createdAt: row.created_at,
    })) });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
