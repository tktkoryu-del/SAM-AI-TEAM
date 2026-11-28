-- Durable per-user queue records for external media tasks.
CREATE TABLE IF NOT EXISTS media_jobs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('tts','lipsync','music','subtitles')),
  provider_task jsonb NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed')),
  result jsonb,
  failure_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK (
    (status IN ('queued','running') AND completed_at IS NULL)
    OR (status IN ('succeeded','failed') AND completed_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS media_jobs_user_created_idx
  ON media_jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS media_jobs_running_idx
  ON media_jobs(status, created_at)
  WHERE status IN ('queued','running');
