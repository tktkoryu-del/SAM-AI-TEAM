export function readSessionToken(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 20 || value.length > 8192) return null;
  return value;
}

export function bearerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}
