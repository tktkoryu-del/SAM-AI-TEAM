import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../../", import.meta.url);
const readSql = relativePath => readFile(new URL(relativePath, root), "utf8");

test("base schema scopes generation idempotency to each user", async () => {
  const sql = await readSql("docs/projects/SAM_AI_VIDEO/database/001_initial_schema.sql");
  assert.match(sql, /unique \(id, user_id\)/i);
  assert.match(sql, /unique \(user_id, idempotency_key\)/i);
  assert.match(sql, /foreign key \(project_id, user_id\) references projects\(id, user_id\)/i);
});

test("job audit records enforce matching job and user ownership", async () => {
  const sql = await readSql("docs/projects/SAM_AI_VIDEO/database/002_job_audit_and_usage.sql");
  assert.match(sql, /foreign key \(job_id, user_id\) references generation_jobs\(id, user_id\)/i);
  assert.match(sql, /unique \(provider_key, provider_usage_id\)/i);
  assert.match(sql, /create table if not exists generation_job_events/i);
});

test("credit ledger migration rejects updates and deletes", async () => {
  const sql = await readSql("docs/projects/SAM_AI_VIDEO/database/003_ledger_immutability.sql");
  assert.match(sql, /before update on credit_ledger/i);
  assert.match(sql, /before delete on credit_ledger/i);
  assert.match(sql, /compensating entry/i);
  assert.match(sql, /must not have truncate/i);
});
