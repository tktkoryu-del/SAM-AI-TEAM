import { describe, expect, it } from "vitest";
import { falMediaApproved, isExplicitlyApproved, videoGenerationApproved } from "../server/generation/approval";

describe("external provider approval gates", () => {
  it("requires both independent flags to be exactly true", () => {
    expect(isExplicitlyApproved(undefined, undefined)).toBe(false);
    expect(isExplicitlyApproved("true", undefined)).toBe(false);
    expect(isExplicitlyApproved(undefined, "true")).toBe(false);
    expect(isExplicitlyApproved("TRUE", "true")).toBe(false);
    expect(isExplicitlyApproved("true", "true")).toBe(true);
  });

  it("keeps video generation disabled unless explicitly enabled and billing-approved", () => {
    expect(videoGenerationApproved({} as NodeJS.ProcessEnv)).toBe(false);
    expect(videoGenerationApproved({ VIDEO_GENERATION_ENABLED: "true" } as NodeJS.ProcessEnv)).toBe(false);
    expect(videoGenerationApproved({
      VIDEO_GENERATION_ENABLED: "true",
      VIDEO_GENERATION_BILLING_APPROVED: "true",
    } as NodeJS.ProcessEnv)).toBe(true);
  });

  it("keeps fal media tasks disabled unless separately approved", () => {
    expect(falMediaApproved({ FAL_KEY: "present" } as NodeJS.ProcessEnv)).toBe(false);
    expect(falMediaApproved({
      FAL_MEDIA_ENABLED: "true",
      FAL_MEDIA_BILLING_APPROVED: "true",
    } as NodeJS.ProcessEnv)).toBe(true);
  });
});
