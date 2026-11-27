import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";

const MAX_BODY_BYTES = 32 * 1024;
const MAX_PROMPT_LENGTH = 1200;
const jobs = new Map();
const idempotency = new Map();

export function validateGeneration(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, code: "INVALID_BODY" };
  }
  if (typeof input.prompt !== "string" || input.prompt.trim().length === 0) {
    return { ok: false, code: "PROMPT_REQUIRED" };
  }
  if (input.prompt.length > MAX_PROMPT_LENGTH) {
    return { ok: false, code: "PROMPT_TOO_LONG" };
  }
  const aspectRatio = input.aspectRatio ?? "16:9";
  const durationSeconds = Number(input.durationSeconds ?? 5);
  const style = input.style ?? "cinematic";
  if (!["16:9", "9:16", "1:1"].includes(aspectRatio)) {
    return { ok: false, code: "UNSUPPORTED_ASPECT_RATIO" };
  }
  if (![5, 10, 15].includes(durationSeconds)) {
    return { ok: false, code: "UNSUPPORTED_DURATION" };
  }
  if (!["cinematic", "anime", "realistic", "3d"].includes(style)) {
    return { ok: false, code: "UNSUPPORTED_STYLE" };
  }
  return {
    ok: true,
    value: { prompt: input.prompt.trim(), aspectRatio, durationSeconds, style }
  };
}

function send(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
      const error = new Error("BODY_TOO_LARGE");
      error.status = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    const error = new Error("INVALID_JSON");
    error.status = 400;
    throw error;
  }
}

export function createApiServer() {
  return createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (request.method === "GET" && url.pathname === "/api/v1/health") {
      return send(response, 200, {
        status: "ok",
        mode: "local-mock",
        generationEnabled: false
      });
    }

    if (request.method === "POST" && url.pathname === "/api/v1/generations") {
      let body;
      try {
        body = await readJson(request);
      } catch (error) {
        return send(response, error.status ?? 400, {
          error: { code: error.message, message: "Request body could not be read." }
        });
      }

      const parsed = validateGeneration(body);
      if (!parsed.ok) {
        return send(response, 422, {
          error: { code: parsed.code, message: "Generation request is invalid." }
        });
      }

      const key = request.headers["idempotency-key"];
      if (typeof key !== "string" || key.length < 8 || key.length > 128) {
        return send(response, 400, {
          error: { code: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header." }
        });
      }
      const requestHash = createHash("sha256").update(JSON.stringify(parsed.value)).digest("hex");
      if (idempotency.has(key)) {
        const previous = idempotency.get(key);
        if (previous.requestHash !== requestHash) {
          return send(response, 409, {
            error: { code: "IDEMPOTENCY_KEY_REUSED", message: "This key was already used with a different request." }
          });
        }
        const existing = jobs.get(previous.jobId);
        return send(response, 200, { job: existing, reused: true });
      }

      const job = {
        id: randomUUID(),
        status: "preview_only",
        provider: null,
        input: parsed.value,
        createdAt: new Date().toISOString(),
        message: "Mock only. No provider call, upload, or credit charge was made."
      };
      jobs.set(job.id, job);
      idempotency.set(key, { jobId: job.id, requestHash });
      return send(response, 202, { job, reused: false });
    }

    const match = url.pathname.match(/^\/api\/v1\/generations\/([0-9a-f-]{36})$/i);
    if (request.method === "GET" && match) {
      const job = jobs.get(match[1]);
      if (!job) {
        return send(response, 404, {
          error: { code: "JOB_NOT_FOUND", message: "Generation job was not found." }
        });
      }
      return send(response, 200, { job });
    }

    return send(response, 404, {
      error: { code: "NOT_FOUND", message: "Route not found." }
    });
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT ?? 8787);
  const host = "127.0.0.1";
  createApiServer().listen(port, host, () => {
    process.stdout.write(`SAM AI VIDEO local mock API listening on http://${host}:${port}\n`);
  });
}
