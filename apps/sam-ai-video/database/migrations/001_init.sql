-- SAM AI VIDEO initial schema.
-- Apply only to a dedicated database after reviewing the migration.
-- All credit amounts are integer units; never use floating point for money.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  auth_subject text UNIQUE,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallets (
  user_id uuid PRIMARY KEY REFERENCES app_users(id) ON DELETE RESTRICT,
  available_credits bigint NOT NULL DEFAULT 0 CHECK (available_credits >= 0),
  reserved_credits bigint NOT NULL DEFAULT 0 CHECK (reserved_credits >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  provider text,
  model text,
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 2000),
  duration_seconds integer NOT NULL CHECK (duration_seconds IN (5, 10)),
  aspect_ratio text NOT NULL CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  estimated_cost_minor bigint CHECK (estimated_cost_minor IS NULL OR estimated_cost_minor >= 0),
  actual_cost_minor bigint CHECK (actual_cost_minor IS NULL OR actual_cost_minor >= 0),
  reserved_credits bigint NOT NULL DEFAULT 0 CHECK (reserved_credits >= 0),
  provider_task_id text UNIQUE,
  output_asset_id uuid,
  failure_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  job_id uuid REFERENCES generation_jobs(id) ON DELETE RESTRICT,
  entry_type text NOT NULL CHECK (entry_type IN ('grant', 'reserve', 'capture', 'refund', 'adjustment')),
  amount bigint NOT NULL CHECK (amount <> 0),
  idempotency_key text NOT NULL UNIQUE,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  storage_key text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size > 0 AND byte_size <= 8388608),
  sha256 text,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $sam$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'generation_jobs_output_asset_fk'
      AND conrelid = 'generation_jobs'::regclass
  ) THEN
    ALTER TABLE generation_jobs
      ADD CONSTRAINT generation_jobs_output_asset_fk
      FOREIGN KEY (output_asset_id) REFERENCES assets(id) ON DELETE SET NULL;
  END IF;
END $sam$;

CREATE TABLE IF NOT EXISTS payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  provider text NOT NULL,
  external_payment_id text,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'cancelled')),
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider, external_payment_id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS generation_jobs_user_created_idx
  ON generation_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS credit_ledger_user_created_idx
  ON credit_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_records_user_created_idx
  ON payment_records(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_created_idx
  ON audit_events(created_at DESC);
