import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkKieCredentials } from "./kie";
import { selectVideoProvider } from "./provider-selection";

vi.mock("./kie", () => ({ checkKieCredentials: vi.fn() }));

describe("video provider failover", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(checkKieCredentials).mockReset();
  });

  it("falls back to Agnes when KIE rejects credentials and Agnes is configured", async () => {
    vi.stubEnv("VIDEO_PROVIDER", "kie");
    vi.stubEnv("AGNES_API_KEY", "free-agnes-key");
    vi.mocked(checkKieCredentials).mockResolvedValue(false);
    await expect(selectVideoProvider()).resolves.toBe("agnes");
  });

  it("keeps KIE when its read-only credential check succeeds", async () => {
    vi.stubEnv("VIDEO_PROVIDER", "kie");
    vi.stubEnv("AGNES_API_KEY", "free-agnes-key");
    vi.mocked(checkKieCredentials).mockResolvedValue(true);
    await expect(selectVideoProvider()).resolves.toBe("kie");
  });

  it("does not select an unconfigured fallback", async () => {
    vi.stubEnv("VIDEO_PROVIDER", "kie");
    vi.stubEnv("AGNES_API_KEY", "");
    vi.mocked(checkKieCredentials).mockResolvedValue(false);
    await expect(selectVideoProvider()).resolves.toBe("kie");
  });
});
