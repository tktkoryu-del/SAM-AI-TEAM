import { isIP } from "node:net";

/**
 * Vercel overwrites x-real-ip with the client IP it observes at its edge.
 * Do not trust arbitrary x-forwarded-for values; they may be client supplied
 * when the app is deployed outside a trusted proxy configuration.
 */
export function getTrustedClientIp(
  headers: Record<string, string | string[] | undefined>,
  remoteAddress?: string,
  trustVercelEdgeHeader = process.env.VERCEL === "1",
): string {
  // Vercel documents x-real-ip as an edge-overwritten header. Do not trust
  // the same header on Render or arbitrary Express deployments, where clients
  // may be able to supply it themselves.
  if (trustVercelEdgeHeader) {
    const vercelIp = headers["x-real-ip"];
    const candidate = typeof vercelIp === "string" ? vercelIp.trim() : "";
    if (candidate && isIP(candidate)) return candidate;
  }

  const fallback = typeof remoteAddress === "string" ? remoteAddress.trim() : "";
  return fallback && isIP(fallback) ? fallback : "unknown";
}
