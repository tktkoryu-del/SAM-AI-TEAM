-- Allow private generated video files to be stored alongside user images.
ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_byte_size_check;
ALTER TABLE assets ADD CONSTRAINT assets_byte_size_check
  CHECK (byte_size > 0 AND byte_size <= 104857600);
