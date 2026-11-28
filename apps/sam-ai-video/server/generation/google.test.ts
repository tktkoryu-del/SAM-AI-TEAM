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

  it("submits a background video interaction using the documented request shape", async () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "true");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "interaction-123" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { submitGoogleVideo } = await import("./google");
    await expect(submitGoogleVideo({
      prompt: "A cinematic scene",
      duration: 8,
      aspectRatio: "16:9",
    })).resolves.toBe("interaction-123");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://aiplatform.googleapis.com/v1beta1/projects/sam-video-project/locations/global/interactions");
    expect(options.headers.Authorization).toBe("Bearer test-oauth-token");
    expect(JSON.parse(options.body)).toMatchObject({
      model: "gemini-omni-1.2-flash",
      background: true,
      store: true,
      input: [{ type: "text", text: "A cinematic scene" }],
      response_format: [{ type: "video", delivery: "inline", aspect_ratio: "16:9", duration: "8s" }],
    });
  });

  it("reads completed inline video data from the model_output step", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const encoded = Buffer.from("inline-mp4").toString("base64");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "interaction-123",
      status: "completed",
      steps: [{ type: "model_output", content: [{ type: "video", mime_type: "video/mp4", data: encoded }] }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).resolves.toMatchObject({
      id: "interaction-123",
      status: "succeeded",
      inlineData: encoded,
      progress: 100,
    });
  });

  it("keeps background interactions running until Google reports completion", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "interaction-123",
      status: "in_progress",
      steps: [],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).resolves.toMatchObject({
      id: "interaction-123",
      status: "running",
      progress: null,
    });
  });

  it("fails clearly when Google returns a GCS URI without configured GCS delivery", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "interaction-123",
      status: "completed",
      steps: [{ type: "model_output", content: [{ type: "video", mime_type: "video/mp4", uri: "gs://bucket/video.mp4" }] }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).resolves.toMatchObject({
      id: "interaction-123",
      status: "failed",
      error: "GOOGLE_GCS_DELIVERY_NOT_CONFIGURED",
    });
  });

  it("classifies network failures while polling as retryable", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const fetchMock = vi.fn().mockRejectedValue(new Error("network unavailable"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).rejects.toThrow("provider_temporary_unavailable");
  });

  it("rejects oversized interaction responses before parsing their JSON body", async () => {
    vi.stubEnv("GOOGLE_VIDEO_ENABLED", "true");
    vi.stubEnv("GOOGLE_VIDEO_BILLING_APPROVED", "true");
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", {
      status: 200,
      headers: { "content-length": String(151 * 1024 * 1024) },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const { pollGoogleVideo } = await import("./google");
    await expect(pollGoogleVideo("interaction-123")).rejects.toThrow("provider_video_too_large");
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
    await expect(downloadGoogleVideo("YQ")).rejects.toThrow("provider_video_payload_invalid");
  });

  it("rejects oversized streamed responses even without a content-length header", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 151) {
          controller.close();
          return;
        }
        sent += 1;
        controller.enqueue(chunk);
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).rejects.toThrow("provider_video_too_large");
  });

  it("classifies interrupted response streams as retryable", async () => {
    vi.stubEnv("GOOGLE_CLOUD_PROJECT", "sam-video-project");
    vi.stubEnv("GOOGLE_APPLICATION_CREDENTIALS_JSON", JSON.stringify({
      type: "service_account",
      project_id: "sam-video-project",
      client_email: "sam@example.iam.gserviceaccount.com",
      private_key: "not-used-by-mocked-auth",
    }));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error("connection reset"));
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(pollGoogleVideo("interaction-123")).rejects.toThrow("provider_temporary_unavailable");
  });

});
