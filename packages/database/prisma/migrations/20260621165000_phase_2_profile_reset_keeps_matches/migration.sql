ALTER TABLE job_matches DROP CONSTRAINT fk_job_matches_profile;

ALTER TABLE job_matches ADD COLUMN stale_at TIMESTAMPTZ;

ALTER TABLE job_matches ALTER COLUMN profile_id DROP NOT NULL;

ALTER TABLE job_matches
  ADD CONSTRAINT fk_job_matches_profile
  FOREIGN KEY (profile_id)
  REFERENCES candidate_profiles(id)
  ON DELETE SET NULL
  ON UPDATE CASCADE;
