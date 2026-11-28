import { afterEach, describe, expect, it, vi } from "vitest";
import { kieVideoReadiness, pollKieVideo, submitKieVideo } from "./kie";

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ["KIE_API_KEY","KIE_VIDEO_ENABLED","KIE_VIDEO_BILLING_APPROVED","VIDEO_GENERATION_ENABLED","VIDEO_GENERATION_BILLING_APPROVED","KIE_VIDEO_RESOLUTION","KIE_FREE_TRIAL_ONLY"]) delete process.env[key];
});

describe("KIE Seedance Mini provider", () => {
  it("keeps generation disabled until all owner approval flags and the key exist", () => {
    process.env.KIE_API_KEY = "test-key";
    expect(kieVideoReadiness().enabled).toBe(false);
    process.env.KIE_VIDEO_ENABLED = "true";
    process.env.KIE_VIDEO_BILLING_APPROVED = "true";
    process.env.VIDEO_GENERATION_ENABLED = "true";
    process.env.VIDEO_GENERATION_BILLING_APPROVED = "true";
    expect(kieVideoReadiness().enabled).toBe(true);
  });

  it("allows the fixed 480p five-second free-trial mode without paid approval flags", async () => {
    process.env.KIE_API_KEY = "test-key";
    process.env.KIE_FREE_TRIAL_ONLY = "true";
    expect(kieVideoReadiness().enabled).toBe(true);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 200, data: { taskId: "task_free" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitKieVideo({ prompt: "A cinematic sunrise", duration: 5, aspectRatio: "16:9" })).resolves.toBe("task_free");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.input.resolution).toBe("480p");
  });

  it("submits the documented Seedance Mini model and returns the task id", async () => {
    Object.assign(process.env, {
      KIE_API_KEY: "test-key",
      KIE_VIDEO_ENABLED: "true",
      KIE_VIDEO_BILLING_APPROVED: "true",
      VIDEO_GENERATION_ENABLED: "true",
      VIDEO_GENERATION_BILLING_APPROVED: "true"
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 200, data: { taskId: "task_123" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(submitKieVideo({ prompt: "A cinematic sunrise", duration: 5, aspectRatio: "16:9" })).resolves.toBe("task_123");
    expect(fetchMock).toHaveBeenCalledWith("https://api.kie.ai/api/v1/jobs/createTask", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ Authorization: "Bearer test-key" })
    }));
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.model).toBe("bytedance/seedance-2-mini");
    expect(body.input.resolution).toBe("480p");
  });

  it("maps a completed task to a validated video URL", async () => {
    process.env.KIE_API_KEY = "test-key";
    const resultJson = JSON.stringify({ resultUrls: ["https://tempfile.aiquickdraw.com/p/video.mp4"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 200, data: { state: "success", progress: 100, resultJson }
    }), { status: 200 })));
    await expect(pollKieVideo("task_123")).resolves.toMatchObject({
      status: "succeeded",
      progress: 100,
      videoUrl: "https://tempfile.aiquickdraw.com/p/video.mp4"
    });
  });

  it("does not accept untrusted output hosts", async () => {
    process.env.KIE_API_KEY = "test-key";
    const resultJson = JSON.stringify({ resultUrls: ["https://attacker.example/video.mp4"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 200, data: { state: "success", resultJson }
    }), { status: 200 })));
    await expect(pollKieVideo("task_123")).rejects.toThrow("provider_url_not_allowed");
  });
});
