import { afterEach, describe, expect, it, vi } from "vitest";
import { generationReservationForProvider } from "./rate-card";

describe("generationReservationForProvider", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("does not charge SAM credits for the free Agnes preview rate", () => {
    expect(generationReservationForProvider("agnes")).toBe(0n);
  });
  it.each(["fal", "google", "unknown"])("keeps %s unavailable without an approved paid rate card", provider => {
    expect(() => generationReservationForProvider(provider, 8)).toThrow("PAID_GENERATION_DISABLED");
  });
  it("requires both explicit Google billing approval and a positive SAM credit rate", () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "false");
    vi.stubEnv("GOOGLE_VIDEO_CREDITS_PER_SECOND", "10");
    expect(() => generationReservationForProvider("google", 8)).toThrow("PAID_GENERATION_DISABLED");
  });
  it("reserves the approved per-second SAM credit amount for Veo", () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "true");
    vi.stubEnv("GOOGLE_VIDEO_CREDITS_PER_SECOND", "10");
    expect(generationReservationForProvider("google", 8)).toBe(80n);
  });
});