import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("google-auth-library", () => ({
  GoogleAuth: class {
    constructor(_options: unknown) {}
    async getClient() {
      return { getAccessToken: async () => ({ token: "test-oauth-token" }) };
    }
  },
}));

import { downloadGoogleVideo, googleVideoReadiness, pollGoogleVideo, submitGoogleVideo } from "./google";

const project = "sam-video-project";
const operation = "projects/sam-video-project/locations/us-central1/publishers/google/models/veo-3.1-generate-001/operations/op-123";
const credentials = JSON.stringify({
  type: "service_account",
  project_id: project,
  client_email: "sam@example.iam.gserviceaccount.com",
  private_key: "mock-private-key",
});

describe("Google Veo 3.1 provider", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "false");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "false");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", "");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS", "");
    vi.stubEnv("GOOGLE_VIDEO_MODEL", "veo-3.1-generate-001");
    vi.stubEnv("GOOGLE_VIDEO_LOCATION", "us-central1");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reports disabled when project credentials and approval are absent", () => {
    expect(googleVideoReadiness()).toMatchObject({
      configured: false, enabled: false, projectConfigured: false,
      credentialsConfigured: false, billingApproved: false, requiresBillingApproval: true,
    });
  });

  it("does not make a provider request before explicit billing approval", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitGoogleVideo({ prompt: "A cinematic scene", duration: 8, aspectRatio: "16:9" }))
      .rejects.toThrow("GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits a documented Veo 3.1 long-running generation request", async () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "true");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: operation }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitGoogleVideo({ prompt: "A cinematic scene", duration: 8, aspectRatio: "9:16" })).resolves.toBe(operation);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://us-central1-aiplatform.googleapis.com/v1/projects/sam-video-project/locations/us-central1/publishers/google/models/veo-3.1-generate-001:predictLongRunning");
    expect(options.headers.Authorization).toBe("Bearer test-oauth-token");
    expect(JSON.parse(options.body)).toEqual({
      instances: [{ prompt: "A cinematic scene" }],
      parameters: { aspectRatio: "9:16", durationSeconds: 8, sampleCount: 1, resolution: "720p" },
    });
  });

  it("rejects unsupported durations and square aspect ratio before network access", async () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "true");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitGoogleVideo({ prompt: "scene", duration: 5, aspectRatio: "16:9" })).rejects.toThrow("duration_not_supported");
    await expect(submitGoogleVideo({ prompt: "scene", duration: 8, aspectRatio: "1:1" })).rejects.toThrow("aspect_ratio_not_supported");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("polls the Veo long-running operation using fetchPredictOperation", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ done: false }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo(operation)).resolves.toMatchObject({ id: operation, status: "running", progress: null });
    expect(fetchMock.mock.calls[0][0]).toBe("https://us-central1-aiplatform.googleapis.com/v1/projects/sam-video-project/locations/us-central1/publishers/google/models/veo-3.1-generate-001:fetchPredictOperation");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ operationName: operation });
  });

  it("returns inline MP4 bytes when the Veo operation is complete", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const encoded = Buffer.from("SAM-test-video-bytes").toString("base64");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      done: true, response: { videos: [{ bytesBase64Encoded: encoded, mimeType: "video/mp4" }] },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo(operation)).resolves.toMatchObject({ status: "succeeded", inlineData: encoded, progress: 100 });
    await expect(downloadGoogleVideo(encoded)).resolves.toMatchObject({ mime: "video/mp4", bytes: Buffer.from("SAM-test-video-bytes") });
  });

  it("classifies a terminal Google operation error as a failed generation", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ done: true, error: { code: 7 } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo(operation)).resolves.toMatchObject({ status: "failed", error: "GOOGLE_VIDEO_GENERATION_FAILED" });
  });

  it("rejects operation names outside the configured project/model", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", project);
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", credentials);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("https://attacker.invalid/operation")).rejects.toThrow("provider_task_id_invalid");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid and oversized video payloads", async () => {
    await expect(downloadGoogleVideo("not base64")).rejects.toThrow("provider_video_payload_invalid");
    await expect(downloadGoogleVideo("")).rejects.toThrow("provider_video_payload_invalid");
    await expect(downloadGoogleVideo("YQ")).rejects.toThrow("provider_video_payload_invalid");
  });
});
