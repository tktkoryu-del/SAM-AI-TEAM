import type { VercelRequest, VercelResponse } from "@vercel/node";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const url = process.env.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  return res.status(200).json({
    authConfigured: Boolean(url && anonKey),
    supabaseUrl: url || null,
    supabaseAnonKey: anonKey || null,
  });
}
