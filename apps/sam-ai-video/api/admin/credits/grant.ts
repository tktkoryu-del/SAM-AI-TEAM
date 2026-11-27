import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../../server/auth/require-user";
import { withTransaction } from "../../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const actor = await requireUser(req, res);
    if (!actor) return;
    if (actor.role !== "admin") return res.status(403).json({ error: "admin_required" });
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const userId = typeof body.userId === "string" ? body.userId : "";
    const rawAmount = typeof body.amount === "string" || typeof body.amount === "number" ? String(body.amount) : "";
    const key = typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return res.status(400).json({ error: "invalid_user_id" });
    if (!/^\d{1,12}$/.test(rawAmount) || BigInt(rawAmount) <= 0n) return res.status(400).json({ error: "invalid_credit_amount" });
    if (!key || key.length > 128) return res.status(400).json({ error: "invalid_idempotency_key" });
    const amount = BigInt(rawAmount);
    const result = await withTransaction(async client => {
      const prior = await client.query("SELECT user_id, amount FROM credit_ledger WHERE idempotency_key=$1", ["admin-grant:"+key]);
      if (prior.rows[0]) {
        if (prior.rows[0].user_id !== userId || BigInt(prior.rows[0].amount) !== amount) throw new Error("idempotency_conflict");
        const current = await client.query("SELECT available_credits FROM wallets WHERE user_id=$1", [userId]);
        return { replayed: true, availableCredits: String(current.rows[0]?.available_credits ?? "0") };
      }
      const wallet = await client.query("SELECT available_credits FROM wallets WHERE user_id=$1 FOR UPDATE", [userId]);
      if (!wallet.rows[0]) throw new Error("wallet_not_found");
      await client.query("UPDATE wallets SET available_credits=available_credits+$2, updated_at=now() WHERE user_id=$1", [userId, amount.toString()]);
      await client.query(
        "INSERT INTO credit_ledger (user_id,entry_type,amount,reserved_delta,idempotency_key,note) VALUES ($1,'grant',$2,0,$3,$4)",
        [userId,amount.toString(),"admin-grant:"+key,"Admin grant by "+actor.id],
      );
      await client.query(
        "INSERT INTO audit_events (actor_user_id,action,target_type,target_id,metadata) VALUES ($1,'credits.grant','user',$2,$3::jsonb)",
        [actor.id,userId,JSON.stringify({ amount: amount.toString(), idempotencyKey: key })],
      );
      const next = BigInt(wallet.rows[0].available_credits) + amount;
      return { replayed: false, availableCredits: next.toString() };
    });
    return res.status(200).json(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    const status = code === "DATABASE_NOT_CONFIGURED" ? 503 : code === "wallet_not_found" ? 404 : code === "idempotency_conflict" ? 409 : 500;
    return res.status(status).json({ error: status === 503 ? "database_not_configured" : code === "wallet_not_found" ? "wallet_not_found" : code === "idempotency_conflict" ? "idempotency_conflict" : "internal_error" });
  }
}
