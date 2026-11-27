-- Track incomplete uploads so they are never exposed as ready assets.
ALTER TABLE assets
  ADD COLUMN IF NOT EXISTS upload_status text NOT NULL DEFAULT 'ready'
    CHECK (upload_status IN ('pending','ready','failed'));
CREATE INDEX IF NOT EXISTS assets_pending_upload_idx
  ON assets(created_at) WHERE upload_status='pending';
