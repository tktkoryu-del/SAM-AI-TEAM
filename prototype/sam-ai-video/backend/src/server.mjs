import { createServer } from "node:http";
import { createHash, createPublicKey, randomUUID, verify as verifySignature } from "node:crypto";
import { readFile } from "node:fs/promises";

const MAX_BODY_BYTES = 32 * 1024;
const MAX_PROMPT_LENGTH = 1200;

// Process-local demo adapter. Production PostgreSQL must implement the same contract
// with one atomic INSERT/unique-conflict transaction on owner + idempotency key.
export function createMemoryGenerationRepository() {
  const jobs = new Map();
  const idempotency = new Map();
  return {
    async findByIdempotencyKey(key) { return idempotency.get(key) ?? null; },
    async create(job, key, requestHash) {
      // This check-and-write is synchronous within one JS turn, so concurrent
      // requests cannot both claim the same key in this process-local adapter.
      const existing = idempotency.get(key);
      if (existing) return { created: false, previous: existing };
      jobs.set(job.id, job);
      idempotency.set(key, { jobId: job.id, requestHash });
      return { created: true, job };
    },
    async getById(id) { return jobs.get(id) ?? null; }
  };
}

function assertRepository(repository) {
  for (const method of ["findByIdempotencyKey", "create", "getById"]) {
    if (typeof repository?.[method] !== "function") {
      throw new TypeError(`Generation repository must implement ${method}().`);
    }
  }
}

export function createBearerAuthenticator(verifyAccessToken) {
  if (typeof verifyAccessToken !== "function") {
    throw new TypeError("A trusted access-token verifier is required.");
  }
  return async request => {
    const header = request.headers.authorization;
    if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
    const token = header.slice(7).trim();
    if (!token) return null;
    try {
      const identity = await verifyAccessToken(token);
      if (!identity || typeof identity.userId !== "string" || !identity.userId) return null;
      return { userId: identity.userId, role: identity.role === "admin" ? "admin" : "user" };
    } catch {
      return null;
    }
  };
}

export function validateGeneration(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, code: "INVALID_BODY" };
  if (typeof input.prompt !== "string" || input.prompt.trim().length === 0) return { ok: false, code: "PROMPT_REQUIRED" };
  if (input.prompt.length > MAX_PROMPT_LENGTH) return { ok: false, code: "PROMPT_TOO_LONG" };
  const aspectRatio = input.aspectRatio ?? "16:9";
  const durationSeconds = input.durationSeconds ?? 5;
  const style = input.style ?? "cinematic";
  if (!["16:9", "9:16", "1:1"].includes(aspectRatio)) return { ok: false, code: "UNSUPPORTED_ASPECT_RATIO" };
  if (![5, 10, 15].includes(durationSeconds)) return { ok: false, code: "UNSUPPORTED_DURATION" };
  if (!["cinematic", "anime", "realistic", "3d"].includes(style)) return { ok: false, code: "UNSUPPORTED_STYLE" };
  return { ok: true, value: { prompt: input.prompt.trim(), aspectRatio, durationSeconds, style } };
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
  try { return JSON.parse(raw || "{}"); }
  catch {
    const error = new Error("INVALID_JSON");
    error.status = 400;
    throw error;
  }
}

export function createMemoryRateLimiter({ limit = 20, windowMs = 60_000, maxKeys = 10_000, now = Date.now } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowMs) || windowMs < 1 ||
      !Number.isSafeInteger(maxKeys) || maxKeys < 1 || typeof now !== "function") {
    throw new TypeError("Invalid rate limiter configuration.");
  }
  const buckets = new Map();
  let operations = 0;
  return Object.freeze({
    consume(key) {
      if (typeof key !== "string" || !key) throw new TypeError("A rate-limit key is required.");
      const current = now();
      const previous = buckets.get(key);
      if (!previous && buckets.size >= maxKeys) {
        // Periodically evict expired buckets before refusing a new key. This
        // bounds memory use even if an attacker rotates source addresses.
        for (const [candidate, bucket] of buckets) {
          if (current - bucket.startedAt >= windowMs) buckets.delete(candidate);
        }
        if (buckets.size >= maxKeys) {
          return { allowed: false, retryAfterMs: windowMs, reason: "capacity" };
        }
      }
      const bucket = !previous || current - previous.startedAt >= windowMs
        ? { startedAt: current, count: 0 }
        : previous;
      if (bucket.count >= limit) {
        return { allowed: false, retryAfterMs: Math.max(0, windowMs - (current - bucket.startedAt)), reason: "limit" };
      }
      bucket.count += 1;
      buckets.set(key, bucket);
      operations += 1;
      if (operations % 256 === 0) {
        for (const [candidate, item] of buckets) {
          if (current - item.startedAt >= windowMs) buckets.delete(candidate);
        }
      }
      return { allowed: true, remaining: limit - bucket.count };
    },
    clear() { buckets.clear(); operations = 0; },
    get size() { return buckets.size; }
  });
}

export function createApiServer({ repository = createMemoryGenerationRepository(), authenticate = null } = {}) {
  assertRepository(repository);
  const rateLimiter = createMemoryRateLimiter({ limit: 20, windowMs: 60_000 });
  if (authenticate !== null && typeof authenticate !== "function") throw new TypeError("authenticate must be a trusted server-side function.");

  return createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (request.method === "GET" && url.pathname === "/api/v1/health") {
      return send(response, 200, { status: "ok", mode: "local-mock", generationEnabled: false });
    }

    const staticFiles = {
      "/": ["../../index.html", "text/html; charset=utf-8"],
      "/index.html": ["../../index.html", "text/html; charset=utf-8"],
      "/app.js": ["../../app.js", "text/javascript; charset=utf-8"],
      "/styles.css": ["../../styles.css", "text/css; charset=utf-8"]
    };
    if (request.method === "GET" && Object.hasOwn(staticFiles, url.pathname)) {
      try {
        const [relativePath, contentType] = staticFiles[url.pathname];
        const content = await readFile(new URL(relativePath, import.meta.url));
        response.writeHead(200, {
          "content-type": contentType,
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer"
        });
        response.end(content);
        return;
      } catch {
        return send(response, 500, { error: { code: "STATIC_ASSET_UNAVAILABLE", message: "The local preview asset could not be loaded." } });
      }
    }

    let identity = null;
    if (authenticate) {
      try { identity = await authenticate(request); } catch { identity = null; }
      if (!identity?.userId) {
        return send(response, 401, { error: { code: "UNAUTHENTICATED", message: "A valid sign-in session is required." } });
      }
    }

    if (request.method === "POST" && url.pathname === "/api/v1/generations") {
      const rate = rateLimiter.consume(request.socket.remoteAddress ?? "unknown");
      if (!rate.allowed) {
        response.setHeader("retry-after", String(Math.ceil(rate.retryAfterMs / 1000)));
        return send(response, 429, { error: { code: "RATE_LIMITED", message: "Too many preview requests. Try again shortly." } });
      }
      let body;
      const contentType = request.headers["content-type"] ?? "";
      if (!/^application\/json(?:\s*;|\s*$)/i.test(contentType)) {
        return send(response, 415, { error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Send the request as application/json." } });
      }
      try { body = await readJson(request); }
      catch (error) {
        return send(response, error.status ?? 400, { error: { code: error.message, message: "Request body could not be read." } });
      }
      const parsed = validateGeneration(body);
      if (!parsed.ok) return send(response, 422, { error: { code: parsed.code, message: "Generation request is invalid." } });

      const key = request.headers["idempotency-key"];
      if (typeof key !== "string" || key.length < 8 || key.length > 128) {
        return send(response, 400, { error: { code: "IDEMPOTENCY_KEY_REQUIRED", message: "Provide an Idempotency-Key header." } });
      }
      const scopedKey = identity ? `${identity.userId}:${key}` : `local:${key}`;
      const requestHash = createHash("sha256").update(JSON.stringify(parsed.value)).digest("hex");
      const previous = await repository.findByIdempotencyKey(scopedKey);
      if (previous) {
        if (previous.requestHash !== requestHash) {
          return send(response, 409, { error: { code: "IDEMPOTENCY_KEY_REUSED", message: "This key was already used with a different request." } });
        }
        const existing = await repository.getById(previous.jobId);
        if (!existing || (identity && existing.ownerId !== identity.userId)) {
          return send(response, 404, { error: { code: "JOB_NOT_FOUND", message: "Generation job was not found." } });
        }
        return send(response, 200, { job: existing, reused: true });
      }

      const job = {
        id: randomUUID(),
        ...(identity ? { ownerId: identity.userId } : {}),
        status: "preview_only",
        provider: null,
        input: parsed.value,
        createdAt: new Date().toISOString(),
        message: "Mock only. No provider call, upload, or credit charge was made."
      };
      const created = await repository.create(job, scopedKey, requestHash);
      // The persistent adapter must implement this operation atomically. If another
      // request won the unique-key race, return that canonical result instead.
      if (!created?.created) {
        const raced = created?.previous;
        if (!raced || raced.requestHash !== requestHash) {
          return send(response, 409, { error: { code: "IDEMPOTENCY_KEY_REUSED", message: "This key was already used with a different request." } });
        }
        const existing = await repository.getById(raced.jobId);
        if (!existing || (identity && existing.ownerId !== identity.userId)) {
          return send(response, 404, { error: { code: "JOB_NOT_FOUND", message: "Generation job was not found." } });
        }
        return send(response, 200, { job: existing, reused: true });
      }
      return send(response, 202, { job: created.job ?? job, reused: false });
    }

    const match = url.pathname.match(/^\/api\/v1\/generations\/([0-9a-f-]{36})$/i);
    if (request.method === "GET" && match) {
      const job = await repository.getById(match[1]);
      if (!job || (identity && job.ownerId !== identity.userId)) {
        return send(response, 404, { error: { code: "JOB_NOT_FOUND", message: "Generation job was not found." } });
      }
      return send(response, 200, { job });
    }

    return send(response, 404, { error: { code: "NOT_FOUND", message: "Route not found." } });
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const port = Number(process.env.PORT ?? 8787);
  const host = "127.0.0.1";
  createApiServer().listen(port, host, () => {
    process.stdout.write(`SAM AI VIDEO local mock API listening on http://${host}:${port}\\n`);
  });
}


// Process-local wallet reference implementation for tests and UI prototyping only.
// Production must replace this with a transactional database implementation.
export function createMemoryWalletRepository() {
  const balances = new Map();
  const ledger = new Map();
  const operations = new Map();

  function validate(userId, amount, key) {
    if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A userId is required.");
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new TypeError("Amount must be a positive safe integer.");
    if (typeof key !== "string" || key.length < 8 || key.length > 128) throw new TypeError("A valid idempotency key is required.");
  }

  function apply(kind, userId, amount, key) {
    validate(userId, amount, key);
    const operationKey = userId + ":" + key;
    const requestHash = kind + ":" + amount;
    const previous = operations.get(operationKey);
    if (previous) {
      if (previous.requestHash !== requestHash) {
        const error = new Error("Idempotency key was reused with a different wallet operation.");
        error.code = "IDEMPOTENCY_KEY_REUSED";
        throw error;
      }
      return { ...previous.result, reused: true };
    }

    const current = balances.get(userId) ?? 0;
    if (kind === "spend" && current < amount) {
      const error = new Error("Insufficient credits.");
      error.code = "INSUFFICIENT_CREDITS";
      throw error;
    }
    const next = kind === "grant" ? current + amount : current - amount;
    if (!Number.isSafeInteger(next) || next < 0) throw new RangeError("Wallet balance is outside the safe integer range.");

    const entry = Object.freeze({
      id: randomUUID(), userId, kind, amount,
      balanceAfter: next, idempotencyKey: key,
      createdAt: new Date().toISOString()
    });
    balances.set(userId, next);
    const entries = ledger.get(userId) ?? [];
    entries.push(entry);
    ledger.set(userId, entries);
    const result = { entry, balance: next };
    operations.set(operationKey, { requestHash, result });
    return { ...result, reused: false };
  }

  return Object.freeze({
    getBalance(userId) { return balances.get(userId) ?? 0; },
    grant(userId, amount, key) { return apply("grant", userId, amount, key); },
    spend(userId, amount, key) { return apply("spend", userId, amount, key); },
    getLedger(userId) { return (ledger.get(userId) ?? []).map(entry => ({ ...entry })); }
  });
}


// Credit reservation lifecycle reference adapter. Process-local only; production
// must perform each transition under a database transaction and row lock.
export function createMemoryCreditReservationRepository() {
  const wallets = new Map();
  const reservations = new Map();
  const operations = new Map();

  function valid(userId, amount, key) {
    if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A userId is required.");
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new TypeError("Amount must be a positive safe integer.");
    if (typeof key !== "string" || key.length < 8 || key.length > 128) throw new TypeError("A valid idempotency key is required.");
  }
  function replay(userId, key, fingerprint) {
    const previous = operations.get(userId + ":" + key);
    if (!previous) return null;
    if (previous.fingerprint !== fingerprint) {
      const error = new Error("Idempotency key was reused with a different reservation operation.");
      error.code = "IDEMPOTENCY_KEY_REUSED";
      throw error;
    }
    return { ...previous.result, reused: true };
  }
  function record(userId, key, fingerprint, result) {
    operations.set(userId + ":" + key, { fingerprint, result });
    return { ...result, reused: false };
  }
  function account(userId) {
    const value = wallets.get(userId) ?? { available: 0, reserved: 0 };
    wallets.set(userId, value);
    return value;
  }
  function balance(userId) {
    const value = account(userId);
    return { available: value.available, reserved: value.reserved, total: value.available + value.reserved };
  }

  return Object.freeze({
    setOpeningBalance(userId, amount) {
      if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A userId is required.");
      if (!Number.isSafeInteger(amount) || amount < 0) throw new TypeError("Opening balance must be a non-negative safe integer.");
      if (wallets.has(userId)) throw new Error("Opening balance can only be set once.");
      wallets.set(userId, { available: amount, reserved: 0 });
    },
    getBalance(userId) { return balance(userId); },
    reserve(userId, amount, key) {
      valid(userId, amount, key);
      const fingerprint = "reserve:" + amount;
      const previous = replay(userId, key, fingerprint);
      if (previous) return previous;
      const value = account(userId);
      if (value.available < amount) {
        const error = new Error("Insufficient available credits.");
        error.code = "INSUFFICIENT_CREDITS";
        throw error;
      }
      value.available -= amount;
      value.reserved += amount;
      const reservation = Object.freeze({
        id: randomUUID(), userId, amount, status: "reserved",
        createdAt: new Date().toISOString()
      });
      reservations.set(reservation.id, reservation);
      return record(userId, key, fingerprint, { reservation, balance: balance(userId) });
    },
    release(userId, reservationId, key) {
      valid(userId, 1, key);
      if (typeof reservationId !== "string" || !reservationId) throw new TypeError("A reservationId is required.");
      const fingerprint = "release:" + reservationId;
      const previous = replay(userId, key, fingerprint);
      if (previous) return previous;
      const reservation = reservations.get(reservationId);
      if (!reservation || reservation.userId !== userId) {
        const error = new Error("Reservation not found.");
        error.code = "RESERVATION_NOT_FOUND";
        throw error;
      }
      if (reservation.status !== "reserved") {
        const error = new Error("Reservation is already finalized.");
        error.code = "RESERVATION_FINALIZED";
        throw error;
      }
      const value = account(userId);
      value.reserved -= reservation.amount;
      value.available += reservation.amount;
      const updated = Object.freeze({ ...reservation, status: "released", finalizedAt: new Date().toISOString() });
      reservations.set(reservationId, updated);
      return record(userId, key, fingerprint, { reservation: updated, balance: this.getBalance(userId) });
    },
    settle(userId, reservationId, actualCost, key) {
      if (typeof userId !== "string" || !userId.trim()) throw new TypeError("A userId is required.");
      if (!Number.isSafeInteger(actualCost) || actualCost < 0) throw new TypeError("Actual cost must be a non-negative safe integer.");
      if (typeof key !== "string" || key.length < 8 || key.length > 128) throw new TypeError("A valid idempotency key is required.");
      if (typeof reservationId !== "string" || !reservationId) throw new TypeError("A reservationId is required.");
      const fingerprint = "settle:" + reservationId + ":" + actualCost;
      const previous = replay(userId, key, fingerprint);
      if (previous) return previous;
      const reservation = reservations.get(reservationId);
      if (!reservation || reservation.userId !== userId) {
        const error = new Error("Reservation not found.");
        error.code = "RESERVATION_NOT_FOUND";
        throw error;
      }
      if (reservation.status !== "reserved") {
        const error = new Error("Reservation is already finalized.");
        error.code = "RESERVATION_FINALIZED";
        throw error;
      }
      if (actualCost > reservation.amount) {
        const error = new Error("Actual cost exceeds reserved credits.");
        error.code = "ACTUAL_COST_EXCEEDS_RESERVATION";
        throw error;
      }
      const value = account(userId);
      value.reserved -= reservation.amount;
      value.available += reservation.amount - actualCost;
      const updated = Object.freeze({
        ...reservation, status: "settled", actualCost,
        refunded: reservation.amount - actualCost,
        finalizedAt: new Date().toISOString()
      });
      reservations.set(reservationId, updated);
      return record(userId, key, fingerprint, { reservation: updated, balance: this.getBalance(userId) });
    }
  });
}


// End-to-end orchestration reference for job state + credit reservation.
// It is intentionally process-local and provider-free; production must persist
// job transitions and wallet changes in the same database transaction.
export function createMemoryGenerationWorkflow({ credits = createMemoryCreditReservationRepository() } = {}) {
  if (!credits || !["reserve", "settle", "release"].every(name => typeof credits[name] === "function")) {
    throw new TypeError("A compatible credit reservation repository is required.");
  }
  const jobs = new Map();
  const createOperations = new Map();
  const finalizeOperations = new Map();

  function requiredText(value, name) {
    if (typeof value !== "string" || !value.trim()) throw new TypeError(name + " is required.");
    return value.trim();
  }
  function idem(key) {
    if (typeof key !== "string" || key.length < 8 || key.length > 128) throw new TypeError("A valid idempotency key is required.");
  }
  function clone(job) { return structuredClone(job); }
  function replay(map, userId, key, fingerprint) {
    const prior = map.get(userId + ":" + key);
    if (!prior) return null;
    if (prior.fingerprint !== fingerprint) {
      const error = new Error("Idempotency key was reused with different workflow input.");
      error.code = "IDEMPOTENCY_KEY_REUSED";
      throw error;
    }
    return { ...prior.result, reused: true };
  }

  return Object.freeze({
    create({ userId, prompt, estimatedCredits, idempotencyKey }) {
      userId = requiredText(userId, "userId");
      prompt = requiredText(prompt, "prompt");
      idem(idempotencyKey);
      if (prompt.length > MAX_PROMPT_LENGTH) throw new RangeError("Prompt is too long.");
      if (!Number.isSafeInteger(estimatedCredits) || estimatedCredits <= 0) throw new TypeError("estimatedCredits must be a positive safe integer.");
      const fingerprint = createHash("sha256").update(JSON.stringify({ prompt, estimatedCredits })).digest("hex");
      const prior = replay(createOperations, userId, idempotencyKey, fingerprint);
      if (prior) return prior;

      // Reserve before exposing a queued job. If any later local step fails,
      // release immediately; production performs both writes transactionally.
      const reservationKey = "job-reserve:" + createHash("sha256").update(userId + ":" + idempotencyKey).digest("hex");
      const reserved = credits.reserve(userId, estimatedCredits, reservationKey);
      const job = Object.freeze({
        id: randomUUID(), userId, prompt, status: "queued",
        estimatedCredits, reservationId: reserved.reservation.id,
        actualCredits: null, createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      jobs.set(job.id, job);
      const result = { job: clone(job), balance: reserved.balance };
      createOperations.set(userId + ":" + idempotencyKey, { fingerprint, result });
      return { ...result, reused: false };
    },
    get(userId, jobId) {
      userId = requiredText(userId, "userId");
      const job = jobs.get(jobId);
      return !job || job.userId !== userId ? null : clone(job);
    },
    markProcessing(userId, jobId) {
      userId = requiredText(userId, "userId");
      const job = jobs.get(jobId);
      if (!job || job.userId !== userId) return null;
      if (job.status !== "queued") {
        const error = new Error("Only queued jobs can enter processing.");
        error.code = "INVALID_JOB_TRANSITION";
        throw error;
      }
      const updated = Object.freeze({ ...job, status: "processing", updatedAt: new Date().toISOString() });
      jobs.set(jobId, updated);
      return clone(updated);
    },
    succeed({ userId, jobId, actualCredits, outputUrl = null, idempotencyKey }) {
      userId = requiredText(userId, "userId");
      idem(idempotencyKey);
      if (!Number.isSafeInteger(actualCredits) || actualCredits < 0) throw new TypeError("actualCredits must be a non-negative safe integer.");
      if (outputUrl !== null) {
        if (typeof outputUrl !== "string") throw new TypeError("outputUrl must be an HTTPS URL.");
        let parsedOutput;
        try { parsedOutput = new URL(outputUrl); } catch { throw new TypeError("outputUrl must be an HTTPS URL."); }
        if (parsedOutput.protocol !== "https:" || parsedOutput.username || parsedOutput.password) throw new TypeError("outputUrl must be a credential-free HTTPS URL.");
        outputUrl = parsedOutput.toString();
      }
      const job = jobs.get(jobId);
      if (!job || job.userId !== userId) return null;
      const fingerprint = "succeed:" + jobId + ":" + actualCredits + ":" + (outputUrl ?? "");
      const prior = replay(finalizeOperations, userId, idempotencyKey, fingerprint);
      if (prior) return prior;
      if (!["queued", "processing"].includes(job.status)) {
        const error = new Error("Job is already finalized.");
        error.code = "JOB_FINALIZED";
        throw error;
      }
      const settlementKey = "job-settle:" + createHash("sha256").update(userId + ":" + idempotencyKey).digest("hex");
      const settlement = credits.settle(userId, job.reservationId, actualCredits, settlementKey);
      const updated = Object.freeze({ ...job, status: "succeeded", actualCredits, outputUrl, updatedAt: new Date().toISOString() });
      jobs.set(jobId, updated);
      const result = { job: clone(updated), balance: settlement.balance };
      finalizeOperations.set(userId + ":" + idempotencyKey, { fingerprint, result });
      return { ...result, reused: false };
    },
    fail({ userId, jobId, reason = "generation_failed", idempotencyKey }) {
      userId = requiredText(userId, "userId");
      idem(idempotencyKey);
      const job = jobs.get(jobId);
      if (!job || job.userId !== userId) return null;
      reason = requiredText(reason, "reason");
      if (reason.length > 120) throw new RangeError("Failure reason must be 120 characters or fewer.");
      const fingerprint = "fail:" + jobId + ":" + reason;
      const prior = replay(finalizeOperations, userId, idempotencyKey, fingerprint);
      if (prior) return prior;
      if (!["queued", "processing"].includes(job.status)) {
        const error = new Error("Job is already finalized.");
        error.code = "JOB_FINALIZED";
        throw error;
      }
      const releaseKey = "job-release:" + createHash("sha256").update(userId + ":" + idempotencyKey).digest("hex");
      const released = credits.release(userId, job.reservationId, releaseKey);
      const updated = Object.freeze({ ...job, status: "failed", failureReason: reason, updatedAt: new Date().toISOString() });
      jobs.set(jobId, updated);
      const result = { job: clone(updated), balance: released.balance };
      finalizeOperations.set(userId + ":" + idempotencyKey, { fingerprint, result });
      return { ...result, reused: false };
    }
  });
}


// Provider boundary. Real providers must be injected server-side; never expose
// provider credentials to browsers. This adapter normalizes asynchronous tasks
// without assuming one vendor's request or response schema.
export function createVideoProviderAdapter({ providerName, submitTask, getTask }) {
  if (typeof providerName !== "string" || !/^[a-z0-9_-]{2,40}$/i.test(providerName)) {
    throw new TypeError("A valid providerName is required.");
  }
  if (typeof submitTask !== "function" || typeof getTask !== "function") {
    throw new TypeError("Provider submitTask and getTask functions are required.");
  }
  const statuses = new Set(["queued", "processing", "succeeded", "failed"]);
  function normalize(task) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      throw new TypeError("Provider returned an invalid task.");
    }
    if (typeof task.id !== "string" || !task.id.trim() || task.id.length > 200) {
      throw new TypeError("Provider returned an invalid task id.");
    }
    if (!statuses.has(task.status)) throw new TypeError("Provider returned an unsupported task status.");
    let outputUrl = null;
    if (task.outputUrl != null) {
      if (typeof task.outputUrl !== "string") throw new TypeError("Provider output URL must be a string.");
      let parsed;
      try { parsed = new URL(task.outputUrl); } catch { throw new TypeError("Provider output URL must be a valid HTTPS URL."); }
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
        throw new TypeError("Provider output URL must be a credential-free HTTPS URL.");
      }
      outputUrl = parsed.toString();
    }
    if (task.status === "succeeded" && !outputUrl) {
      throw new TypeError("A succeeded provider task must include an output URL.");
    }
    const failureCode = task.failureCode == null ? null : String(task.failureCode).slice(0, 120);
    return Object.freeze({ provider: providerName, providerTaskId: task.id, status: task.status, outputUrl, failureCode });
  }
  return Object.freeze({
    async submit(input, { idempotencyKey } = {}) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Provider input must be an object.");
      if (typeof idempotencyKey !== "string" || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
        throw new TypeError("A valid provider idempotency key is required.");
      }
      return normalize(await submitTask(structuredClone(input), { idempotencyKey }));
    },
    async get(providerTaskId) {
      if (typeof providerTaskId !== "string" || !providerTaskId.trim() || providerTaskId.length > 200) {
        throw new TypeError("A valid provider task id is required.");
      }
      return normalize(await getTask(providerTaskId));
    }
  });
}


// Process-local coordinator joining the wallet workflow to an injected provider.
// A production implementation must persist providerTaskId, job state, webhook
// inbox, and settlement atomically; this adapter is for contract tests only.
export function createMemoryVideoGenerationCoordinator({
  workflow,
  provider,
  estimateCredits,
  measureActualCredits,
  persistOutput
} = {}) {
  if (!workflow || !["create", "get", "markProcessing", "succeed", "fail"].every(name => typeof workflow[name] === "function")) {
    throw new TypeError("A compatible generation workflow is required.");
  }
  if (!provider || typeof provider.submit !== "function" || typeof provider.get !== "function") {
    throw new TypeError("A compatible video provider adapter is required.");
  }
  for (const [name, fn] of Object.entries({ estimateCredits, measureActualCredits, persistOutput })) {
    if (typeof fn !== "function") throw new TypeError(name + " must be a function.");
  }
  const providerTasks = new Map();

  return Object.freeze({
    async create({ userId, prompt, generationInput, idempotencyKey }) {
      const estimatedCredits = await estimateCredits(generationInput);
      const created = workflow.create({ userId, prompt, estimatedCredits, idempotencyKey });
      const existingTask = providerTasks.get(created.job.id);
      if (existingTask) return { ...created, providerTask: existingTask, reused: true };
      try {
        const providerTask = await provider.submit(generationInput, {
          idempotencyKey: "sam-job-" + created.job.id
        });
        providerTasks.set(created.job.id, providerTask);
        return { ...created, providerTask, reused: created.reused };
      } catch (error) {
        workflow.fail({
          userId, jobId: created.job.id,
          reason: "provider_submission_failed",
          idempotencyKey: "coordinator-fail:" + created.job.id
        });
        throw error;
      }
    },
    async poll({ userId, jobId }) {
      const job = workflow.get(userId, jobId);
      if (!job) return null;
      if (job.status === "succeeded" || job.status === "failed") return { job, terminal: true };
      const providerTask = providerTasks.get(jobId);
      if (!providerTask) {
        const error = new Error("Provider task handle is unavailable; reconciliation is required.");
        error.code = "PROVIDER_TASK_UNAVAILABLE";
        throw error;
      }
      const current = await provider.get(providerTask.providerTaskId);
      if (current.status === "queued") return { job, providerTask: current, terminal: false };
      if (current.status === "processing") {
        if (job.status === "queued") workflow.markProcessing(userId, jobId);
        return { job: workflow.get(userId, jobId), providerTask: current, terminal: false };
      }
      if (current.status === "failed") {
        const failed = workflow.fail({
          userId, jobId,
          reason: current.failureCode || "provider_generation_failed",
          idempotencyKey: "coordinator-fail:" + jobId
        });
        return { ...failed, providerTask: current, terminal: true };
      }
      if (typeof current.outputUrl !== "string" || current.outputUrl.length > 2048) {
        throw new TypeError("Provider output must be a valid HTTPS URL.");
      }
      let providerOutput;
      try { providerOutput = new URL(current.outputUrl); } catch { throw new TypeError("Provider output must be a valid HTTPS URL."); }
      if (providerOutput.protocol !== "https:" || !providerOutput.hostname ||
          providerOutput.username || providerOutput.password || providerOutput.hostname === "localhost" ||
          providerOutput.hostname.endsWith(".localhost") || providerOutput.hostname.endsWith(".local") ||
          /^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(providerOutput.hostname) ||
          providerOutput.hostname.startsWith("[") || providerOutput.hash) {
        throw new TypeError("Provider output URL is not eligible for remote persistence.");
      }
      // Production persistOutput must additionally enforce a provider CDN hostname
      // allowlist and resolve/pin public IPs to prevent DNS-rebinding SSRF.
      const durableOutput = await persistOutput(providerOutput.toString(), { userId, jobId, provider: current.provider });
      if (typeof durableOutput !== "string") throw new TypeError("persistOutput must return a durable HTTPS URL.");
      let parsed;
      try { parsed = new URL(durableOutput); } catch { throw new TypeError("persistOutput must return a durable HTTPS URL."); }
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
        throw new TypeError("persistOutput must return a credential-free HTTPS URL.");
      }
      const actualCredits = await measureActualCredits({ job, providerTask: current });
      const completed = workflow.succeed({
        userId, jobId, actualCredits, outputUrl: parsed.toString(),
        idempotencyKey: "coordinator-success:" + jobId
      });
      return { ...completed, outputUrl: parsed.toString(), providerTask: current, terminal: true };
    }
  });
}


// Verify fal's documented Ed25519 webhook signature over the original raw body.
// Fetch/cache the official JWKS separately; callers must pass current keys here.
// This helper does not parse JSON or mutate a job.
export function verifyFalWebhook({ headers, rawBody, publicKeys, nowSeconds = Math.floor(Date.now() / 1000), toleranceSeconds = 300 } = {}) {
  if (!headers || typeof headers !== "object") return { ok: false, reason: "missing_headers" };
  const header = name => headers[name] ?? headers[name.toLowerCase()];
  const requestId = header("X-Fal-Webhook-Request-Id");
  const userId = header("X-Fal-Webhook-User-Id");
  const timestamp = header("X-Fal-Webhook-Timestamp");
  const signatureHex = header("X-Fal-Webhook-Signature");
  if (![requestId, userId, timestamp, signatureHex].every(value => typeof value === "string" && value.length > 0)) {
    return { ok: false, reason: "missing_signature_headers" };
  }
  if (typeof rawBody !== "string" && !Buffer.isBuffer(rawBody)) return { ok: false, reason: "invalid_raw_body" };
  if (!Array.isArray(publicKeys) || publicKeys.length === 0) return { ok: false, reason: "missing_public_keys" };
  if (!/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: "invalid_timestamp" };
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(nowSeconds) || !Number.isSafeInteger(toleranceSeconds) || toleranceSeconds < 0 ||
      Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
    return { ok: false, reason: "stale_timestamp" };
  }
  if (!/^[a-f0-9]{128}$/i.test(signatureHex)) return { ok: false, reason: "invalid_signature_encoding" };
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, "utf8");
  const bodyHash = createHash("sha256").update(body).digest("hex");
  const message = Buffer.from([requestId, userId, timestamp, bodyHash].join("\n"), "utf8");
  const signature = Buffer.from(signatureHex, "hex");
  const ed25519SpkiPrefix = Buffer.from("302a300506032b6570032100", "hex");

  for (const candidate of publicKeys) {
    try {
      if (typeof candidate?.x !== "string") continue;
      const rawKey = Buffer.from(candidate.x, "base64url");
      if (rawKey.length !== 32) continue;
      const key = createPublicKey({
        key: Buffer.concat([ed25519SpkiPrefix, rawKey]),
        format: "der",
        type: "spki"
      });
      if (verifySignature(null, message, key, signature)) {
        return { ok: true, requestId, userId, timestamp: timestampSeconds };
      }
    } catch {
      // Ignore malformed/stale JWKS entries and try the remaining keys.
    }
  }
  return { ok: false, reason: "signature_mismatch" };
}
