import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireUser } from "../../server/auth/require-user";
import { getPool } from "../../server/db";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "method_not_allowed" }); }
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    if (user.role !== "admin") return res.status(403).json({ error: "admin_required" });
    const pool = getPool();
    const [users, jobs, wallets, payments, assets] = await Promise.all([
      pool.query("SELECT count(*)::text AS total, count(*) FILTER (WHERE status='active')::text AS active FROM app_users"),
      pool.query("SELECT count(*)::text AS total, count(*) FILTER (WHERE status='succeeded')::text AS succeeded, count(*) FILTER (WHERE status='failed')::text AS failed, count(*) FILTER (WHERE status IN ('queued','running'))::text AS in_progress FROM generation_jobs"),
      pool.query("SELECT coalesce(sum(available_credits),0)::text AS available, coalesce(sum(reserved_credits),0)::text AS reserved FROM wallets"),
      pool.query("SELECT currency, count(*)::text AS total, coalesce(sum(amount_minor) FILTER (WHERE status='paid'),0)::text AS paid_minor FROM payment_records GROUP BY currency ORDER BY currency"),
      pool.query("SELECT count(*)::text AS total, coalesce(sum(byte_size),0)::text AS bytes FROM assets")
    ]);
    return res.status(200).json({ users: users.rows[0], generations: jobs.rows[0], wallets: wallets.rows[0], payments: payments.rows, assets: assets.rows[0] });
  } catch (error) {
    const code = error instanceof Error ? error.message : "internal_error";
    return res.status(code === "DATABASE_NOT_CONFIGURED" ? 503 : 500).json({ error: code === "DATABASE_NOT_CONFIGURED" ? "database_not_configured" : "internal_error" });
  }
}
