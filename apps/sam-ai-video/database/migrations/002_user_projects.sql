-- User-owned project storage. Apply after 001_init.sql.
CREATE TABLE IF NOT EXISTS user_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 2000),
  aspect_ratio text NOT NULL DEFAULT '16:9' CHECK (aspect_ratio IN ('16:9','9:16','1:1')),
  duration_seconds integer NOT NULL DEFAULT 5 CHECK (duration_seconds IN (5,10)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_projects_owner_updated_idx
  ON user_projects(user_id, updated_at DESC);
