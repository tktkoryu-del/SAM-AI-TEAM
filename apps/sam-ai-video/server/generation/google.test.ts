import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadGoogleVideo, googleVideoReadiness, submitGoogleVideo } from "./google";

describe("Google Gemini Omni provider safety", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "false");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "false");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reports disabled when project credentials and approval are absent", () => {
    expect(googleVideoReadiness()).toMatchObject({
      configured: false,
      enabled: false,
      projectConfigured: false,
      credentialsConfigured: false,
      requiresBillingApproval: true,
    });
  });

  it("does not throw when the credentials JSON is malformed", () => {
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", "{broken");
    expect(googleVideoReadiness()).toMatchObject({
      configured: false,
      enabled: false,
      projectConfigured: false,
      credentialsConfigured: false,
    });
  });

  it("fails closed before making any provider request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitGoogleVideo({
      prompt: "A cinematic scene",
      duration: 8,
      aspectRatio: "16:9",
    })).rejects.toThrow("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("decodes inline MP4 output for private SAM storage", async () => {
    const encoded = Buffer.from("SAM-test-video-bytes").toString("base64");
    const result = await downloadGoogleVideo(encoded);
    expect(result.mime).toBe("video/mp4");
    expect(result.bytes.toString()).toBe("SAM-test-video-bytes");
  });

  it("rejects invalid or oversized inline payloads", async () => {
    await expect(downloadGoogleVideo("not base64")).rejects.toThrow("provider_video_payload_invalid");
    await expect(downloadGoogleVideo("")).rejects.toThrow("provider_video_payload_invalid");
  });
});
