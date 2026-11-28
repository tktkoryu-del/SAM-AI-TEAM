import { afterEach, describe, expect, it, vi } from "vitest";
import { submitFalMedia } from "./fal-media";

describe("fal media execution approval", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("does not contact fal when a key exists but explicit approval is absent", async () => {
    const fetchMock = vi.fn();
    vi.stubEnv("FAL_KEY", "test-key");
    vi.stubEnv("FAL_MEDIA_ENABLED", "false");
    vi.stubEnv("FAL_MEDIA_BILLING_APPROVED", "false");
    vi.stubGlobal("fetch", fetchMock);

    await expect(submitFalMedia("tts", { text: "مرحبا" }))
      .rejects.toThrow("MEDIA_GENERATION_REQUIRES_FINAL_APPROVAL");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not contact fal when only the enable flag is present", async () => {
    const fetchMock = vi.fn();
    vi.stubEnv("FAL_KEY", "test-key");
    vi.stubEnv("FAL_MEDIA_ENABLED", "true");
    vi.stubEnv("FAL_MEDIA_BILLING_APPROVED", "");
    vi.stubGlobal("fetch", fetchMock);

    await expect(submitFalMedia("music", { prompt: "cinematic" }))
      .rejects.toThrow("MEDIA_GENERATION_REQUIRES_FINAL_APPROVAL");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
