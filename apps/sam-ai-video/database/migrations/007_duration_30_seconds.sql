-- Align saved projects and generation jobs with the studio's 30-second option.
ALTER TABLE generation_jobs
  DROP CONSTRAINT IF EXISTS generation_jobs_duration_seconds_check;
ALTER TABLE generation_jobs
  ADD CONSTRAINT generation_jobs_duration_seconds_check
  CHECK (duration_seconds IN (5, 8, 10, 30));

ALTER TABLE user_projects
  DROP CONSTRAINT IF EXISTS user_projects_duration_seconds_check;
ALTER TABLE user_projects
  ADD CONSTRAINT user_projects_duration_seconds_check
  CHECK (duration_seconds IN (5, 8, 10, 30));
