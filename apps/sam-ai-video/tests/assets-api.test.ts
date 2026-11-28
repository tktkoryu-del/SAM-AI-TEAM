import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  query: vi.fn(),
  withTransaction: vi.fn(),
  pollGoogleVideo: vi.fn(),
  downloadGoogleVideo: vi.fn(),
}));

vi.mock("../server/auth/require-user", () => ({
  requireUser: mocks.requireUser,
}));
vi.mock("../server/db", () => ({
  getPool: () => ({ query: mocks.query }),
  withTransaction: mocks.withTransaction,
}));
vi.mock("../server/generation/google", () => ({
  pollGoogleVideo: mocks.pollGoogleVideo,
  downloadGoogleVideo: mocks.downloadGoogleVideo,
}));

function responseMock() {
  const response: any = {
    headers: {},
    statusCode: 200,
    body: undefined,
    setHeader: vi.fn((name: string, value: unknown) => { response.headers[name] = value; }),
    status: vi.fn((code: number) => { response.statusCode = code; return response; }),
    json: vi.fn((body: unknown) => { response.body = body; return response; }),
    send: vi.fn((body: unknown) => { response.body = body; return response; }),
  };
  return response;
}

function request(method: string, values: Record<string, unknown> = {}) {
  return { method, headers: { authorization: "Bearer test" }, query: {}, body: {}, ...values } as any;
}

describe("private asset and Google video API integration contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OBJECT_STORAGE_MODE", "database");
    mocks.requireUser.mockResolvedValue({ id: "user-111", status: "active" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects non-canonical base64 image uploads before writing to PostgreSQL", async () => {
    const handler = (await import("../api/assets/upload")).default;
    const res = responseMock();
    await handler(request("POST", { body: { contentType: "image/png", data: "YQ" } }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "invalid_upload" });
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("stores valid uploaded assets as private and ready", async () => {
    mocks.query.mockResolvedValue({ rows: [] });
    const handler = (await import("../api/assets/upload")).default;
    const res = responseMock();
    const data = Buffer.from("image-bytes").toString("base64");
    await handler(request("POST", { body: { contentType: "image/png", data } }), res);
    expect(res.statusCode).toBe(201);
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("'private','ready'"),
      expect.arrayContaining(["user-111", "image/png", data.length ? Buffer.from(data, "base64").length : 0]),
    );
    expect(res.body).toMatchObject({ status: "ready", contentType: "image/png" });
  });

  it("rejects MP4 uploads larger than 100 MB before signing storage", async () => {
    vi.stubEnv("SUPABASE_URL", "https://storage.example");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubEnv("OBJECT_STORAGE_BUCKET", "sam-private");
    const handler = (await import("../api/assets/upload-url")).default;
    const res = responseMock();
    await handler(request("POST", { body: { contentType: "video/mp4", size: 100 * 1024 * 1024 + 1 } }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({ error: "unsupported_file", maxBytes: 100 * 1024 * 1024 });
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("creates a private pending MP4 asset and returns a signed upload URL", async () => {
    vi.stubEnv("SUPABASE_URL", "https://storage.example");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    vi.stubEnv("OBJECT_STORAGE_BUCKET", "sam-private");
    mocks.query.mockResolvedValue({ rows: [{ id: "223e4567-e89b-42d3-a456-426614174000" }] });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ signedURL: "/storage/v1/object/upload/sign/sam-private/user/file.mp4", token: "signed-token" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const handler = (await import("../api/assets/upload-url")).default;
    const res = responseMock();
    await handler(request("POST", { body: { contentType: "video/mp4", size: 1024 } }), res);
    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({
      assetId: "223e4567-e89b-42d3-a456-426614174000",
      uploadUrl: "https://storage.example/storage/v1/object/upload/sign/sam-private/user/file.mp4",
      expiresInSeconds: 7200,
    });
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining("'private','pending'"),
      ["user-111", expect.stringContaining("sam-private/user-111/"), "video/mp4", 1024],
    );
  });

  it("does not disclose an asset belonging to another user", async () => {
    mocks.query.mockResolvedValue({ rows: [] });
    const handler = (await import("../api/assets/download")).default;
    const res = responseMock();
    await handler(request("GET", {
      query: { id: "123e4567-e89b-42d3-a456-426614174000" },
    }), res);
    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: "asset_not_found" });
    const [sql, params] = mocks.query.mock.calls[0];
    expect(sql).toContain("id=$1 AND user_id=$2 AND visibility='private' AND upload_status='ready'");
    expect(params).toEqual(["123e4567-e89b-42d3-a456-426614174000", "user-111"]);
  });

  it("streams a ready private MP4 with safe download headers", async () => {
    const bytes = Buffer.from("SAM-MP4-test");
    mocks.query.mockResolvedValue({ rows: [{
      mime_type: "video/mp4",
      content_bytes: bytes,
      sha256: "abc123",
    }] });
    const handler = (await import("../api/assets/download")).default;
    const res = responseMock();
    await handler(request("GET", {
      query: { id: "123e4567-e89b-42d3-a456-426614174000" },
    }), res);
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe(bytes);
    expect(res.headers).toMatchObject({
      "Cache-Control": "private, no-store",
      "Content-Type": "video/mp4",
      "Content-Length": bytes.length,
      "X-Content-Type-Options": "nosniff",
      ETag: '"abc123"',
    });
  });

  it("finalizes a completed Google MP4 once as a private asset owned by the requesting user", async () => {
    const jobId = "123e4567-e89b-42d3-a456-426614174000";
    const assetId = "223e4567-e89b-42d3-a456-426614174000";
    const bytes = Buffer.from("SAM-generated-mp4");
    mocks.query
      .mockResolvedValueOnce({ rows: [{
        id: jobId, status: "running", provider: "google",
        provider_task_id: "interaction_123", output_asset_id: null, failure_code: null,
        reserved_credits: "0", actual_credits: null,
      }] })
      .mockResolvedValueOnce({ rows: [{
        id: jobId, prompt: "A test video", duration_seconds: 5,
        aspect_ratio: "16:9", status: "succeeded", failure_code: null,
        output_asset_id: assetId, created_at: new Date(0), completed_at: new Date(1),
      }] });
    mocks.pollGoogleVideo.mockResolvedValue({
      id: "interaction_123", status: "succeeded", progress: 100, inlineData: "bXA0",
    });
    mocks.downloadGoogleVideo.mockResolvedValue({ bytes, mime: "video/mp4" });
    const txQuery = vi.fn()
      .mockResolvedValueOnce({ rows: [{ id: jobId, status: "running", reserved_credits: "0", actual_credits: null }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    mocks.withTransaction.mockImplementation(async (work: (client: any) => Promise<unknown>) =>
      work({ query: txQuery }),
    );

    const handler = (await import("../api/generations/[id]")).default;
    const res = responseMock();
    await handler(request("GET", {
      params: { id: jobId },
      query: {},
    }), res);

    expect(mocks.pollGoogleVideo).toHaveBeenCalledWith("interaction_123");
    expect(mocks.downloadGoogleVideo).toHaveBeenCalledWith("bXA0");
    const [insertSql, insertParams] = txQuery.mock.calls[1];
    expect(insertSql).toContain("'private','ready'");
    expect(insertParams).toEqual([
      expect.any(String), "user-111", expect.stringContaining("db/user-111/"),
      "video/mp4", bytes.length, expect.any(String), bytes,
    ]);
    expect(txQuery.mock.calls[2][0]).toContain("SET status=$2,actual_credits=$3,output_asset_id=COALESCE($4,output_asset_id)");
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      job: { status: "succeeded", output_asset_id: assetId },
      downloadUrl: "/api/assets/download?id=" + assetId,
    });
  });
});
