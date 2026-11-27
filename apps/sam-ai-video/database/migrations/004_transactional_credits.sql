-- Transactional credits and generation idempotency.
ALTER TABLE generation_jobs
  ADD COLUMN IF NOT EXISTS idempotency_key text;
CREATE UNIQUE INDEX IF NOT EXISTS generation_jobs_user_idempotency_idx
  ON generation_jobs(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE credit_ledger
  ADD COLUMN IF NOT EXISTS reserved_delta bigint NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS app_users_role_status_idx ON app_users(role, status);
CREATE INDEX IF NOT EXISTS assets_user_created_idx ON assets(user_id, created_at DESC);
