import { afterEach, describe, expect, it, vi } from "vitest";
import { createReferenceImageUrl, verifyReferenceImageToken } from "./reference";

const assetId = "123e4567-e89b-42d3-a456-426614174000";

describe("signed reference image URLs", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("creates a short-lived HTTPS URL that verifies", () => {
    vi.stubEnv("AUTH_JWT_SECRET", "test-secret-with-at-least-32-characters-long");
    const url = new URL(createReferenceImageUrl(assetId, "https://sam-ai-video.onrender.com"));
    expect(url.pathname).toBe("/api/assets/reference");
    expect(verifyReferenceImageToken(assetId, url.searchParams.get("expires") || "", url.searchParams.get("signature") || "")).toBe(true);
  });

  it("rejects expired, malformed, or tampered signatures", () => {
    vi.stubEnv("AUTH_JWT_SECRET", "test-secret-with-at-least-32-characters-long");
    const expires = String(Math.floor(Date.now() / 1000) - 1);
    expect(verifyReferenceImageToken(assetId, expires, "0".repeat(64))).toBe(false);
    expect(verifyReferenceImageToken("not-an-id", String(Math.floor(Date.now() / 1000) + 60), "0".repeat(64))).toBe(false);
  });

  it("rejects non-HTTPS public origins", () => {
    vi.stubEnv("AUTH_JWT_SECRET", "test-secret-with-at-least-32-characters-long");
    expect(() => createReferenceImageUrl(assetId, "http://example.com")).toThrow("REFERENCE_BASE_URL_MUST_USE_HTTPS");
  });
});
