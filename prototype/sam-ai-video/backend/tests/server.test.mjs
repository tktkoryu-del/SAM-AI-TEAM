import test from "node:test";
import assert from "node:assert/strict";
import { createApiServer, validateGeneration } from "../src/server.mjs";

test("generation input validation rejects missing and oversized prompts", () => {
  assert.equal(validateGeneration({ prompt: " " }).code, "PROMPT_REQUIRED");
  assert.equal(validateGeneration({ prompt: "x".repeat(1201) }).code, "PROMPT_TOO_LONG");
});

test("generation input validation accepts supported settings only", () => {
  assert.equal(validateGeneration({ prompt: "A quiet forest" }).ok, true);
  assert.equal(validateGeneration({ prompt: "A scene", aspectRatio: "4:3" }).code, "UNSUPPORTED_ASPECT_RATIO");
  assert.equal(validateGeneration({ prompt: "A scene", durationSeconds: 7 }).code, "UNSUPPORTED_DURATION");
});

test("health route identifies the server as local mock with generation disabled", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.mode, "local-mock");
  assert.equal(body.generationEnabled, false);
});

test("generation route is mock-only and idempotent", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = () => fetch(`${base}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "test-key-0001" },
    body: JSON.stringify({ prompt: "A cinematic sunrise" })
  });
  const first = await send();
  const firstBody = await first.json();
  const second = await send();
  const secondBody = await second.json();
  assert.equal(first.status, 202);
  assert.equal(firstBody.job.status, "preview_only");
  assert.equal(firstBody.job.provider, null);
  assert.match(firstBody.job.message, /No provider call/);
  assert.equal(second.status, 200);
  assert.equal(secondBody.reused, true);
  assert.equal(secondBody.job.id, firstBody.job.id);
});

test("generation route requires an idempotency key", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt: "A cinematic sunrise" })
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "IDEMPOTENCY_KEY_REQUIRED");
});


test("idempotency key cannot be reused with a different payload", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/generations`;
  const send = prompt => fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "same-key-0001" },
    body: JSON.stringify({ prompt })
  });
  assert.equal((await send("A quiet forest")).status, 202);
  const conflict = await send("A busy city");
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error.code, "IDEMPOTENCY_KEY_REUSED");
});

test("generation job can be retrieved by its returned id", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const created = await fetch(`${base}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "retrieve-key-01" },
    body: JSON.stringify({ prompt: "A mountain sunrise" })
  });
  const { job } = await created.json();
  const fetched = await fetch(`${base}/api/v1/generations/${job.id}`);
  assert.equal(fetched.status, 200);
  assert.equal((await fetched.json()).job.id, job.id);
});

test("invalid JSON and unknown routes return safe errors", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const invalid = await fetch(`${base}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "invalid-json-01" },
    body: "{"
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, "INVALID_JSON");
  const missing = await fetch(`${base}/not-a-route`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, "NOT_FOUND");
});


test("duration must be a number, not a numeric string", () => {
  assert.equal(validateGeneration({ prompt: "A scene", durationSeconds: "5" }).code, "UNSUPPORTED_DURATION");
});

test("oversized request bodies are rejected before JSON parsing", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "large-body-0001" },
    body: JSON.stringify({ prompt: "x".repeat(33 * 1024) })
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error.code, "BODY_TOO_LARGE");
});


test("database design documents append-only credit ledger protection", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const sqlPath = fileURLToPath(new URL("../../../../docs/projects/SAM_AI_VIDEO/database/002_job_audit_and_usage.sql", import.meta.url));
  const sql = await readFile(sqlPath, "utf8");
  assert.match(sql, /before update on credit_ledger/i);
  assert.match(sql, /before delete on credit_ledger/i);
  assert.match(sql, /compensating entry/i);
  assert.match(sql, /must not have truncate/i);
});

test("database design links job events to the same owning user", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const sqlPath = fileURLToPath(new URL("../../../../docs/projects/SAM_AI_VIDEO/database/002_job_audit_and_usage.sql", import.meta.url));
  const sql = await readFile(sqlPath, "utf8");
  assert.match(sql, /foreign key \(job_id, user_id\) references generation_jobs\(id, user_id\)/i);
  assert.match(sql, /unique \(provider_key, provider_usage_id\)/i);
});


test("trusted bearer authenticator rejects missing and invalid tokens", async () => {
  const { createBearerAuthenticator } = await import("../src/server.mjs");
  const authenticate = createBearerAuthenticator(async token => {
    if (token !== "signed-valid-token") throw new Error("invalid token");
    return { userId: "user-123", role: "admin" };
  });
  assert.equal(await authenticate({ headers: {} }), null);
  assert.equal(await authenticate({ headers: { authorization: "Bearer bad-token" } }), null);
  assert.deepEqual(await authenticate({ headers: { authorization: "Bearer signed-valid-token" } }), {
    userId: "user-123", role: "admin"
  });
});

test("protected API routes fail closed and enforce job ownership", async t => {
  const { createBearerAuthenticator } = await import("../src/server.mjs");
  const authenticate = createBearerAuthenticator(async token => {
    if (token === "alice-token") return { userId: "alice" };
    if (token === "bob-token") return { userId: "bob" };
    throw new Error("invalid token");
  });
  const server = createApiServer({ authenticate });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const anonymous = await fetch(`${base}/api/v1/generations`, {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "anon-key-0001" },
    body: JSON.stringify({ prompt: "A test scene" })
  });
  assert.equal(anonymous.status, 401);
  const created = await fetch(`${base}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "alice-key-0001", authorization: "Bearer alice-token" },
    body: JSON.stringify({ prompt: "Alice scene" })
  });
  const { job } = await created.json();
  const bobRead = await fetch(`${base}/api/v1/generations/${job.id}`, {
    headers: { authorization: "Bearer bob-token" }
  });
  assert.equal(bobRead.status, 404);
  const aliceRead = await fetch(`${base}/api/v1/generations/${job.id}`, {
    headers: { authorization: "Bearer alice-token" }
  });
  assert.equal(aliceRead.status, 200);
});


test("database design enables forced tenant RLS and transaction-local identity", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const sqlPath = fileURLToPath(new URL("../../../../docs/projects/SAM_AI_VIDEO/database/002_job_audit_and_usage.sql", import.meta.url));
  const sql = await readFile(sqlPath, "utf8");
  assert.match(sql, /create or replace function sam_private\.current_user_id\(\)/i);
  assert.match(sql, /nullif\(current_setting\('app\.user_id', true\), ''\)::uuid/i);
  assert.match(sql, /alter table generation_jobs force row level security/i);
  assert.match(sql, /create policy generation_jobs_owner_all/i);
  assert.match(sql, /alter table payment_events force row level security/i);
  assert.match(sql, /must not have bypassrls/i);
  assert.match(sql, /wallets_wallet_function_update_self/i);
  assert.match(sql, /credit_ledger_wallet_function_insert_self/i);
  assert.match(sql, /p_user_id <> sam_private\.current_user_id\(\)/i);
  assert.match(sql, /wallet actor does not match transaction identity/i);
  assert.match(sql, /connection-pool state must/i);
  assert.match(sql, /never leak identity/i);
});


test("generation endpoint rejects non-JSON content types", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/generations`, {
    method: "POST",
    headers: { "content-type": "text/plain", "idempotency-key": "wrong-type-0001" },
    body: JSON.stringify({ prompt: "A test scene" })
  });
  assert.equal(response.status, 415);
  assert.equal((await response.json()).error.code, "UNSUPPORTED_MEDIA_TYPE");
});

test("concurrent identical requests create only one canonical mock job", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/generations`;
  const send = () => fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "parallel-key-0001" },
    body: JSON.stringify({ prompt: "One canonical scene" })
  });
  const responses = await Promise.all([send(), send()]);
  const bodies = await Promise.all(responses.map(response => response.json()));
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 202]);
  assert.equal(bodies[0].job.id, bodies[1].job.id);
  assert.equal(bodies.filter(body => body.reused === false).length, 1);
  assert.equal(bodies.filter(body => body.reused === true).length, 1);
});


test("database design prevents cross-tenant source asset attachment", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const sqlPath = fileURLToPath(new URL("../../../../docs/projects/SAM_AI_VIDEO/database/001_initial_schema.sql", import.meta.url));
  const sql = await readFile(sqlPath, "utf8");
  assert.match(sql, /unique \(id, user_id\)/i);
  assert.match(sql, /foreign key \(source_asset_id, user_id\) references assets\(id, user_id\)/i);
});


test("wallet grants and spends integer credits with an append-only ledger view", async () => {
  const { createMemoryWalletRepository } = await import("../src/server.mjs");
  const wallet = createMemoryWalletRepository();
  assert.equal(wallet.getBalance("alice"), 0);
  const grant = wallet.grant("alice", 100, "grant-test-0001");
  assert.equal(grant.balance, 100);
  const spend = wallet.spend("alice", 35, "spend-test-0001");
  assert.equal(spend.balance, 65);
  assert.deepEqual(wallet.getLedger("alice").map(row => [row.kind, row.amount, row.balanceAfter]), [
    ["grant", 100, 100], ["spend", 35, 65]
  ]);
  const altered = wallet.getLedger("alice");
  altered[0].amount = 9999;
  assert.equal(wallet.getLedger("alice")[0].amount, 100);
});

test("wallet prevents overspending, invalid amounts, and cross-user balance leakage", async () => {
  const { createMemoryWalletRepository } = await import("../src/server.mjs");
  const wallet = createMemoryWalletRepository();
  wallet.grant("alice", 20, "grant-test-0002");
  assert.throws(() => wallet.spend("alice", 21, "spend-test-0002"), error => error.code === "INSUFFICIENT_CREDITS");
  assert.throws(() => wallet.grant("alice", 1.5, "fractional-001"), /positive safe integer/);
  assert.equal(wallet.getBalance("bob"), 0);
  assert.equal(wallet.getLedger("alice").length, 1);
});

test("wallet idempotency replays identical operations and rejects changed operations", async () => {
  const { createMemoryWalletRepository } = await import("../src/server.mjs");
  const wallet = createMemoryWalletRepository();
  const first = wallet.grant("alice", 50, "wallet-key-0001");
  const replay = wallet.grant("alice", 50, "wallet-key-0001");
  assert.equal(replay.reused, true);
  assert.equal(replay.entry.id, first.entry.id);
  assert.equal(wallet.getBalance("alice"), 50);
  assert.throws(
    () => wallet.spend("alice", 10, "wallet-key-0001"),
    error => error.code === "IDEMPOTENCY_KEY_REUSED"
  );
  assert.equal(wallet.getLedger("alice").length, 1);
});


test("wallet SQL migration uses atomic ledger and balance mutation with scoped execution", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const sqlPath = fileURLToPath(new URL("../../../../docs/projects/SAM_AI_VIDEO/database/002_job_audit_and_usage.sql", import.meta.url));
  const sql = await readFile(sqlPath, "utf8");
  assert.match(sql, /function sam_private\.apply_credit_entry/i);
  assert.match(sql, /security definer/i);
  assert.match(sql, /pg_advisory_xact_lock/i);
  assert.match(sql, /for update/i);
  assert.match(sql, /insufficient credits/i);
  assert.match(sql, /p_delta is null/i);
  assert.match(sql, /length\(p_idempotency_key\) > 128/i);
  assert.match(sql, /revoke all on function sam_private\.apply_credit_entry[\s\S]*from public/i);
  assert.match(sql, /Do not grant this function to anon\/authenticated browser roles/i);
});


test("credit reservations release unused credits after successful generation", async () => {
  const { createMemoryCreditReservationRepository } = await import("../src/server.mjs");
  const wallet = createMemoryCreditReservationRepository();
  wallet.setOpeningBalance("alice", 100);
  const reserved = wallet.reserve("alice", 40, "reserve-key-0001");
  assert.deepEqual(reserved.balance, { available: 60, reserved: 40, total: 100 });
  const settled = wallet.settle("alice", reserved.reservation.id, 25, "settle-key-0001");
  assert.equal(settled.reservation.status, "settled");
  assert.equal(settled.reservation.refunded, 15);
  assert.deepEqual(settled.balance, { available: 75, reserved: 0, total: 75 });
});

test("credit reservations can be released after failed generation", async () => {
  const { createMemoryCreditReservationRepository } = await import("../src/server.mjs");
  const wallet = createMemoryCreditReservationRepository();
  wallet.setOpeningBalance("alice", 80);
  const reserved = wallet.reserve("alice", 30, "reserve-key-0002");
  const released = wallet.release("alice", reserved.reservation.id, "release-key-0001");
  assert.equal(released.reservation.status, "released");
  assert.deepEqual(released.balance, { available: 80, reserved: 0, total: 80 });
});

test("credit reservations enforce ownership, sufficient funds, and one finalization", async () => {
  const { createMemoryCreditReservationRepository } = await import("../src/server.mjs");
  const wallet = createMemoryCreditReservationRepository();
  wallet.setOpeningBalance("alice", 10);
  assert.throws(() => wallet.reserve("alice", 11, "reserve-key-0003"), error => error.code === "INSUFFICIENT_CREDITS");
  const reserved = wallet.reserve("alice", 10, "reserve-key-0004");
  assert.throws(() => wallet.release("bob", reserved.reservation.id, "release-key-0002"), error => error.code === "RESERVATION_NOT_FOUND");
  wallet.release("alice", reserved.reservation.id, "release-key-0003");
  assert.throws(() => wallet.settle("alice", reserved.reservation.id, 1, "settle-key-0002"), error => error.code === "RESERVATION_FINALIZED");
});

test("credit reservation idempotency replays safely and rejects changed operations", async () => {
  const { createMemoryCreditReservationRepository } = await import("../src/server.mjs");
  const wallet = createMemoryCreditReservationRepository();
  wallet.setOpeningBalance("alice", 50);
  const first = wallet.reserve("alice", 20, "reserve-key-0005");
  const replay = wallet.reserve("alice", 20, "reserve-key-0005");
  assert.equal(replay.reused, true);
  assert.equal(replay.reservation.id, first.reservation.id);
  assert.throws(() => wallet.reserve("alice", 21, "reserve-key-0005"), error => error.code === "IDEMPOTENCY_KEY_REUSED");
  assert.equal(wallet.getBalance("alice").available, 30);
});


test("credit reservation can settle a zero-cost successful job", async () => {
  const { createMemoryCreditReservationRepository } = await import("../src/server.mjs");
  const wallet = createMemoryCreditReservationRepository();
  wallet.setOpeningBalance("alice", 12);
  const reserved = wallet.reserve("alice", 5, "reserve-key-0006");
  const settled = wallet.settle("alice", reserved.reservation.id, 0, "settle-key-0003");
  assert.equal(settled.reservation.actualCost, 0);
  assert.equal(settled.reservation.refunded, 5);
  assert.deepEqual(settled.balance, { available: 12, reserved: 0, total: 12 });
});


test("generation workflow reserves credits, tracks processing, and settles actual usage", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 100);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const created = workflow.create({ userId: "alice", prompt: "A cinematic desert", estimatedCredits: 40, idempotencyKey: "workflow-create-01" });
  assert.equal(created.job.status, "queued");
  assert.deepEqual(created.balance, { available: 60, reserved: 40, total: 100 });
  assert.equal(workflow.markProcessing("alice", created.job.id).status, "processing");
  const completed = workflow.succeed({ userId: "alice", jobId: created.job.id, actualCredits: 28, idempotencyKey: "workflow-done-0001" });
  assert.equal(completed.job.status, "succeeded");
  assert.equal(completed.job.actualCredits, 28);
  assert.deepEqual(completed.balance, { available: 72, reserved: 0, total: 72 });
  assert.equal(workflow.get("bob", created.job.id), null);
});

test("generation workflow releases reserved credits on terminal failure", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 70);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const created = workflow.create({ userId: "alice", prompt: "A rainy city", estimatedCredits: 30, idempotencyKey: "workflow-create-02" });
  const failed = workflow.fail({ userId: "alice", jobId: created.job.id, reason: "provider_timeout", idempotencyKey: "workflow-fail-0001" });
  assert.equal(failed.job.status, "failed");
  assert.equal(failed.job.failureReason, "provider_timeout");
  assert.deepEqual(failed.balance, { available: 70, reserved: 0, total: 70 });
});

test("generation workflow is idempotent and rejects invalid terminal transitions", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 100);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const input = { userId: "alice", prompt: "A snowy mountain", estimatedCredits: 25, idempotencyKey: "workflow-create-03" };
  const first = workflow.create(input);
  const replay = workflow.create(input);
  assert.equal(replay.reused, true);
  assert.equal(replay.job.id, first.job.id);
  const doneInput = { userId: "alice", jobId: first.job.id, actualCredits: 10, idempotencyKey: "workflow-done-0002" };
  const done = workflow.succeed(doneInput);
  const doneReplay = workflow.succeed(doneInput);
  assert.equal(doneReplay.reused, true);
  assert.equal(doneReplay.job.id, done.job.id);
  assert.throws(() => workflow.fail({ userId: "alice", jobId: first.job.id, idempotencyKey: "workflow-fail-0002" }), error => error.code === "JOB_FINALIZED");
  assert.throws(() => workflow.succeed({ ...doneInput, actualCredits: 11 }), error => error.code === "IDEMPOTENCY_KEY_REUSED");
  assert.throws(() => workflow.succeed({ ...doneInput, idempotencyKey: "workflow-done-0003" }), error => error.code === "JOB_FINALIZED");
});

test("generation workflow rejects insufficient credits and cross-user finalization", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 5);
  const workflow = createMemoryGenerationWorkflow({ credits });
  assert.throws(() => workflow.create({ userId: "alice", prompt: "Too expensive", estimatedCredits: 6, idempotencyKey: "workflow-create-04" }), error => error.code === "INSUFFICIENT_CREDITS");
  credits.setOpeningBalance("bob", 20);
  const created = workflow.create({ userId: "bob", prompt: "Bob's video", estimatedCredits: 10, idempotencyKey: "workflow-create-05" });
  assert.equal(workflow.succeed({ userId: "alice", jobId: created.job.id, actualCredits: 1, idempotencyKey: "workflow-done-0003" }), null);
  assert.equal(workflow.get("alice", created.job.id), null);
});


test("generation workflow accepts maximum-length idempotency keys without internal key overflow", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 50);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const created = workflow.create({
    userId: "alice", prompt: "Long idempotency key",
    estimatedCredits: 10, idempotencyKey: "k".repeat(128)
  });
  assert.equal(created.job.status, "queued");
  assert.equal(created.balance.available, 40);
});

test("generation workflow validates failure reasons before releasing credits", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 50);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const created = workflow.create({
    userId: "alice", prompt: "Failure validation",
    estimatedCredits: 10, idempotencyKey: "failure-create-01"
  });
  assert.throws(() => workflow.fail({
    userId: "alice", jobId: created.job.id,
    reason: { unsafe: "object" }, idempotencyKey: "failure-object-01"
  }), /reason is required/);
  assert.throws(() => workflow.fail({
    userId: "alice", jobId: created.job.id,
    reason: "x".repeat(121), idempotencyKey: "failure-long-001"
  }), /120 characters or fewer/);
  assert.deepEqual(credits.getBalance("alice"), { available: 40, reserved: 10, total: 50 });
  const failed = workflow.fail({
    userId: "alice", jobId: created.job.id,
    reason: "provider_timeout", idempotencyKey: "failure-valid-01"
  });
  assert.equal(failed.job.failureReason, "provider_timeout");
  assert.equal(failed.balance.available, 50);
});


test("provider adapter normalizes submit and poll responses without exposing credentials", async () => {
  const { createVideoProviderAdapter } = await import("../src/server.mjs");
  const seen = [];
  const provider = createVideoProviderAdapter({
    providerName: "test-provider",
    async submitTask(input, options) {
      seen.push({ input, options });
      return { id: "task-123", status: "queued" };
    },
    async getTask(id) {
      assert.equal(id, "task-123");
      return { id, status: "succeeded", outputUrl: "https://cdn.example.test/video.mp4" };
    }
  });
  const submitted = await provider.submit({ prompt: "A test video" }, { idempotencyKey: "provider-key-01" });
  assert.deepEqual(submitted, {
    provider: "test-provider", providerTaskId: "task-123",
    status: "queued", outputUrl: null, failureCode: null
  });
  assert.deepEqual(seen[0].options, { idempotencyKey: "provider-key-01" });
  assert.equal((await provider.get("task-123")).status, "succeeded");
  assert.equal((await provider.get("task-123")).outputUrl, "https://cdn.example.test/video.mp4");
});

test("provider adapter rejects malformed task states and unsafe output URLs", async () => {
  const { createVideoProviderAdapter } = await import("../src/server.mjs");
  let task = { id: "task-456", status: "processing" };
  const provider = createVideoProviderAdapter({
    providerName: "test-provider",
    async submitTask() { return task; },
    async getTask() { return task; }
  });
  task = { id: "task-456", status: "complete" };
  await assert.rejects(() => provider.get("task-456"), /unsupported task status/);
  task = { id: "task-456", status: "succeeded", outputUrl: "http://cdn.example.test/video.mp4" };
  await assert.rejects(() => provider.get("task-456"), /HTTPS URL/);
  task = { id: "task-456", status: "succeeded", outputUrl: "https://user:pass@cdn.example.test/video.mp4" };
  await assert.rejects(() => provider.get("task-456"), /credential-free HTTPS/);
  task = { id: "task-456", status: "succeeded" };
  await assert.rejects(() => provider.get("task-456"), /must include an output URL/);
});

test("provider adapter validates task identifiers and idempotency keys", async () => {
  const { createVideoProviderAdapter } = await import("../src/server.mjs");
  const provider = createVideoProviderAdapter({
    providerName: "test-provider",
    async submitTask() { return { id: "task-789", status: "queued" }; },
    async getTask() { return { id: "task-789", status: "queued" }; }
  });
  await assert.rejects(() => provider.submit({ prompt: "x" }, { idempotencyKey: "short" }), /idempotency key/);
  await assert.rejects(() => provider.get(""), /task id/);
});


test("provider coordinator settles credits only after durable output persistence", async () => {
  const {
    createMemoryCreditReservationRepository,
    createMemoryGenerationWorkflow,
    createMemoryVideoGenerationCoordinator
  } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 100);
  const workflow = createMemoryGenerationWorkflow({ credits });
  let providerStatus = { provider: "test-provider", providerTaskId: "task-001", status: "queued", outputUrl: null, failureCode: null };
  const persisted = [];
  const coordinator = createMemoryVideoGenerationCoordinator({
    workflow,
    provider: {
      async submit(input, options) {
        assert.equal(options.idempotencyKey.startsWith("sam-job-"), true);
        return providerStatus;
      },
      async get() { return providerStatus; }
    },
    async estimateCredits() { return 40; },
    async measureActualCredits() { return 25; },
    async persistOutput(url, meta) {
      persisted.push({ url, meta });
      return "https://private-storage.example.test/alice/video.mp4";
    }
  });
  const created = await coordinator.create({
    userId: "alice", prompt: "A test scene", generationInput: { prompt: "A test scene" },
    idempotencyKey: "coordinator-create-01"
  });
  assert.equal(created.job.status, "queued");
  assert.equal(created.balance.available, 60);
  providerStatus = { ...providerStatus, status: "processing" };
  assert.equal((await coordinator.poll({ userId: "alice", jobId: created.job.id })).job.status, "processing");
  providerStatus = { ...providerStatus, status: "succeeded", outputUrl: "https://provider.example.test/output.mp4" };
  const completed = await coordinator.poll({ userId: "alice", jobId: created.job.id });
  assert.equal(completed.job.status, "succeeded");
  assert.equal(completed.outputUrl, "https://private-storage.example.test/alice/video.mp4");
  assert.equal(persisted.length, 1);
  assert.deepEqual(completed.balance, { available: 75, reserved: 0, total: 75 });
  assert.equal((await coordinator.poll({ userId: "alice", jobId: created.job.id })).terminal, true);
});

test("provider coordinator releases reserved credits when provider submission fails", async () => {
  const {
    createMemoryCreditReservationRepository,
    createMemoryGenerationWorkflow,
    createMemoryVideoGenerationCoordinator
  } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 80);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const coordinator = createMemoryVideoGenerationCoordinator({
    workflow,
    provider: {
      async submit() { throw new Error("provider unavailable"); },
      async get() { throw new Error("not used"); }
    },
    async estimateCredits() { return 30; },
    async measureActualCredits() { return 0; },
    async persistOutput() { return "https://private-storage.example.test/output.mp4"; }
  });
  await assert.rejects(() => coordinator.create({
    userId: "alice", prompt: "Submission failure", generationInput: { prompt: "x" },
    idempotencyKey: "coordinator-create-02"
  }), /provider unavailable/);
  assert.deepEqual(credits.getBalance("alice"), { available: 80, reserved: 0, total: 80 });
});

test("provider coordinator does not settle credits if durable output persistence fails", async () => {
  const {
    createMemoryCreditReservationRepository,
    createMemoryGenerationWorkflow,
    createMemoryVideoGenerationCoordinator
  } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 60);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const providerTask = { provider: "test-provider", providerTaskId: "task-003", status: "succeeded", outputUrl: "https://provider.example.test/out.mp4", failureCode: null };
  const coordinator = createMemoryVideoGenerationCoordinator({
    workflow,
    provider: { async submit() { return providerTask; }, async get() { return providerTask; } },
    async estimateCredits() { return 20; },
    async measureActualCredits() { return 10; },
    async persistOutput() { throw new Error("storage unavailable"); }
  });
  const created = await coordinator.create({
    userId: "alice", prompt: "Storage failure", generationInput: { prompt: "x" },
    idempotencyKey: "coordinator-create-03"
  });
  await assert.rejects(() => coordinator.poll({ userId: "alice", jobId: created.job.id }), /storage unavailable/);
  assert.deepEqual(credits.getBalance("alice"), { available: 40, reserved: 20, total: 60 });
  assert.equal(workflow.get("alice", created.job.id).status, "queued");
});


test("local API server serves the studio UI and static assets on the same origin", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(base + "/");
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.match(await home.text(), /SAM AI VIDEO/);
  const script = await fetch(base + "/app.js");
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.match(await script.text(), /api\/v1\/generations/);
  const styles = await fetch(base + "/styles.css");
  assert.equal(styles.status, 200);
  assert.match(styles.headers.get("content-type"), /text\/css/);
  const traversal = await fetch(base + "/../../README.md");
  assert.equal(traversal.status, 404);
});


test("generation workflow persists only safe durable HTTPS output URLs", async () => {
  const { createMemoryCreditReservationRepository, createMemoryGenerationWorkflow } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 20);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const created = workflow.create({
    userId: "alice", prompt: "Output URL validation",
    estimatedCredits: 10, idempotencyKey: "output-create-01"
  });
  assert.throws(() => workflow.succeed({
    userId: "alice", jobId: created.job.id, actualCredits: 5,
    outputUrl: "http://unsafe.example.test/out.mp4", idempotencyKey: "output-fail-01"
  }), /HTTPS URL/);
  assert.throws(() => workflow.succeed({
    userId: "alice", jobId: created.job.id, actualCredits: 5,
    outputUrl: "https://user:pass@example.test/out.mp4", idempotencyKey: "output-fail-02"
  }), /credential-free HTTPS/);
  assert.equal(workflow.get("alice", created.job.id).status, "queued");
  const done = workflow.succeed({
    userId: "alice", jobId: created.job.id, actualCredits: 5,
    outputUrl: "https://storage.example.test/alice/out.mp4", idempotencyKey: "output-done-01"
  });
  assert.equal(done.job.outputUrl, "https://storage.example.test/alice/out.mp4");
});


test("fal webhook verifier authenticates raw body with Ed25519 and enforces freshness", async () => {
  const { createHash, generateKeyPairSync, sign } = await import("node:crypto");
  const { verifyFalWebhook } = await import("../src/server.mjs");
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ format: "der", type: "spki" });
  const jwk = { x: der.subarray(-32).toString("base64url") };
  const rawBody = Buffer.from('{"request_id":"req-1","status":"OK"}', "utf8");
  const requestId = "req-1";
  const userId = "sam-user";
  const timestamp = "1795800000";
  const bodyHash = createHash("sha256").update(rawBody).digest("hex");
  const message = Buffer.from([requestId, userId, timestamp, bodyHash].join("\n"), "utf8");
  const signature = sign(null, message, privateKey).toString("hex");
  const headers = {
    "X-Fal-Webhook-Request-Id": requestId,
    "X-Fal-Webhook-User-Id": userId,
    "X-Fal-Webhook-Timestamp": timestamp,
    "X-Fal-Webhook-Signature": signature
  };
  const valid = verifyFalWebhook({ headers, rawBody, publicKeys: [jwk], nowSeconds: 1795800000 });
  assert.deepEqual(valid, { ok: true, requestId, userId, timestamp: 1795800000 });
  assert.equal(verifyFalWebhook({ headers, rawBody: Buffer.from("tampered"), publicKeys: [jwk], nowSeconds: 1795800000 }).reason, "signature_mismatch");
  assert.equal(verifyFalWebhook({ headers, rawBody, publicKeys: [jwk], nowSeconds: 1795800400 }).reason, "stale_timestamp");
  assert.equal(verifyFalWebhook({ headers: {}, rawBody, publicKeys: [jwk] }).reason, "missing_signature_headers");
});


test("memory rate limiter enforces a bounded window and resets deterministically", async () => {
  const { createMemoryRateLimiter } = await import("../src/server.mjs");
  let now = 1000;
  const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 1000, now: () => now });
  assert.deepEqual(limiter.consume("127.0.0.1"), { allowed: true, remaining: 1 });
  assert.deepEqual(limiter.consume("127.0.0.1"), { allowed: true, remaining: 0 });
  assert.deepEqual(limiter.consume("127.0.0.1"), { allowed: false, retryAfterMs: 1000, reason: "limit" });
  assert.deepEqual(limiter.consume("127.0.0.2"), { allowed: true, remaining: 1 });
  now += 1000;
  assert.deepEqual(limiter.consume("127.0.0.1"), { allowed: true, remaining: 1 });
});

test("local preview API returns 429 with Retry-After after its per-IP limit", async t => {
  const server = createApiServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  let last;
  for (let i = 0; i < 21; i += 1) {
    last = await fetch(base + "/api/v1/generations", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": `rate-limit-${String(i).padStart(4,"0")}` },
      body: JSON.stringify({ prompt: "Rate limit test" })
    });
  }
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get("retry-after")) >= 1);
  const payload = await last.json();
  assert.equal(payload.error.code, "RATE_LIMITED");
});


test("rate limiter bounds memory when clients rotate keys and evicts expired buckets", async () => {
  const { createMemoryRateLimiter } = await import("../src/server.mjs");
  let now = 0;
  const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 2, now: () => now });
  assert.equal(limiter.consume("client-a").allowed, true);
  assert.equal(limiter.consume("client-b").allowed, true);
  assert.deepEqual(limiter.consume("client-c"), { allowed: false, retryAfterMs: 1000, reason: "capacity" });
  assert.equal(limiter.size, 2);
  now = 1000;
  assert.equal(limiter.consume("client-c").allowed, true);
  assert.equal(limiter.size, 1);
  limiter.clear();
  assert.equal(limiter.size, 0);
});


test("provider coordinator rejects unsafe output URLs before calling storage", async () => {
  const {
    createMemoryCreditReservationRepository,
    createMemoryGenerationWorkflow,
    createMemoryVideoGenerationCoordinator
  } = await import("../src/server.mjs");
  const credits = createMemoryCreditReservationRepository();
  credits.setOpeningBalance("alice", 50);
  const workflow = createMemoryGenerationWorkflow({ credits });
  const providerTask = {
    provider: "test-provider", providerTaskId: "task-unsafe",
    status: "succeeded", outputUrl: "http://127.0.0.1/private", failureCode: null
  };
  let storageCalls = 0;
  const coordinator = createMemoryVideoGenerationCoordinator({
    workflow,
    provider: { async submit() { return providerTask; }, async get() { return providerTask; } },
    async estimateCredits() { return 20; },
    async measureActualCredits() { return 10; },
    async persistOutput() { storageCalls += 1; return "https://storage.example.test/out.mp4"; }
  });
  const created = await coordinator.create({
    userId: "alice", prompt: "Unsafe provider URL",
    generationInput: { prompt: "x" }, idempotencyKey: "unsafe-url-create-01"
  });
  await assert.rejects(() => coordinator.poll({ userId: "alice", jobId: created.job.id }), /not eligible/);
  assert.equal(storageCalls, 0);
  assert.deepEqual(credits.getBalance("alice"), { available: 30, reserved: 20, total: 50 });
});
