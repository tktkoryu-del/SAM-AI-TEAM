-- Private object storage fallback backed by the existing PostgreSQL instance.
ALTER TABLE assets ADD COLUMN IF NOT EXISTS content_bytes bytea;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS upload_status text NOT NULL DEFAULT 'ready'
  CHECK (upload_status IN ('pending','ready','failed'));
ALTER TABLE assets ALTER COLUMN storage_key DROP NOT NULL;
CREATE INDEX IF NOT EXISTS assets_user_created_idx ON assets(user_id,created_at DESC);
