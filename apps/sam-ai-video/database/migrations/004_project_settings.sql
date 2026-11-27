-- Persist studio options without assuming a specific video provider.
ALTER TABLE user_projects
  ADD COLUMN IF NOT EXISTS quality_preset text NOT NULL DEFAULT 'standard'
    CHECK (quality_preset IN ('standard','high')),
  ADD COLUMN IF NOT EXISTS feature_settings jsonb NOT NULL DEFAULT
    '{"lipSync":true,"captions":true,"music":false,"effects":false}'::jsonb;
