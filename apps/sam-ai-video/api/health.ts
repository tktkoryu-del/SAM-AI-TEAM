import type { VercelRequest, VercelResponse } from "@vercel/node";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    ok: true,
    service: "sam-ai-video-api",
    generationEnabled: false,
    paymentsEnabled: false,
    databaseConfigured: Boolean(process.env.DATABASE_URL),
  });
}
