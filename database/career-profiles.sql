CREATE TABLE IF NOT EXISTS career_profile_versions (
  version TEXT PRIMARY KEY,
  profile JSONB NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'rejected')),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS career_profile_cache (
  cache_key TEXT PRIMARY KEY,
  profile_version TEXT NOT NULL REFERENCES career_profile_versions(version),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION prevent_career_profile_rewrite() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.version IS DISTINCT FROM OLD.version OR NEW.profile IS DISTINCT FROM OLD.profile THEN
    RAISE EXCEPTION 'Career profile versions are immutable; create a new version';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER career_profile_version_immutable
  BEFORE UPDATE OF version, profile ON career_profile_versions
  FOR EACH ROW EXECUTE FUNCTION prevent_career_profile_rewrite();
