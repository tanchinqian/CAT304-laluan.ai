-- Tables of the laluan.ai database, grouped by module as in the ERD.
-- The API applies this file on every start, so each statement must be safe to repeat.
-- Apply career-profiles.sql first: student refers to career_profile_version.

-- Catalogue: Student Profile and Academic Input
CREATE TABLE IF NOT EXISTS programme (
  programme_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  academic_year TEXT,
  electives_to_choose INTEGER,
  free_module_min_credits INTEGER,
  source_file TEXT
);

-- Catalogue: Learning Recommendation
-- type: C = USM course, E = external resource
CREATE TABLE IF NOT EXISTS learning_activity (
  activity_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  type CHAR(1) NOT NULL CHECK (type IN ('C', 'E')),
  source TEXT
);

CREATE TABLE IF NOT EXISTS course (
  course_id TEXT PRIMARY KEY REFERENCES learning_activity(activity_id),
  credits NUMERIC(4, 1),
  mapping_status TEXT,
  prerequisite_status TEXT
);

CREATE TABLE IF NOT EXISTS external_resource (
  resource_id TEXT PRIMARY KEY REFERENCES learning_activity(activity_id),
  provider TEXT,
  url TEXT,
  level TEXT,
  duration_hours NUMERIC(7, 2),
  cost TEXT
);

CREATE TABLE IF NOT EXISTS activity_prerequisite (
  activity_id TEXT REFERENCES learning_activity(activity_id),
  prerequisite_id TEXT REFERENCES learning_activity(activity_id),
  PRIMARY KEY (activity_id, prerequisite_id)
);

CREATE TABLE IF NOT EXISTS programme_requirement (
  programme_id TEXT REFERENCES programme(programme_id),
  course_id TEXT REFERENCES course(course_id),
  listed_code TEXT,
  listed_name TEXT,
  credits NUMERIC(4, 1),
  category TEXT,
  PRIMARY KEY (programme_id, course_id)
);

-- Catalogue: NLP Skill-Gap Analysis
CREATE TABLE IF NOT EXISTS career (
  career_id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill (
  skill_id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_alias (
  alias_id TEXT PRIMARY KEY,
  alias TEXT NOT NULL,
  skill_id TEXT NOT NULL REFERENCES skill(skill_id)
);

CREATE TABLE IF NOT EXISTS career_skill (
  career_id TEXT REFERENCES career(career_id),
  skill_id TEXT REFERENCES skill(skill_id),
  PRIMARY KEY (career_id, skill_id)
);

CREATE TABLE IF NOT EXISTS activity_skill (
  activity_id TEXT REFERENCES learning_activity(activity_id),
  skill_id TEXT REFERENCES skill(skill_id),
  PRIMARY KEY (activity_id, skill_id)
);

CREATE TABLE IF NOT EXISTS course_outcome (
  outcome_id TEXT PRIMARY KEY,
  outcome_text TEXT NOT NULL,
  course_id TEXT NOT NULL REFERENCES course(course_id)
);

-- Student Profile and Academic Input
-- extra_details keeps what has no column of its own: career search results waiting
-- on screen, how the plan was generated, and results of a previous programme.
CREATE TABLE IF NOT EXISTS student (
  user_id TEXT PRIMARY KEY,
  year_of_study SMALLINT NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
  current_semester TEXT,
  timetable_semester TEXT NOT NULL,
  career_title TEXT,
  analysis_status TEXT,
  plan_status TEXT,
  plan_needs_update BOOLEAN NOT NULL DEFAULT FALSE,
  catalogue_edition TEXT,
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ,
  extra_details JSONB NOT NULL DEFAULT '{}',
  programme_id TEXT REFERENCES programme(programme_id),
  career_id TEXT REFERENCES career(career_id),
  comparison_career_id TEXT REFERENCES career(career_id),
  profile_version TEXT REFERENCES career_profile_versions(version)
);

-- result is empty when a course is only ticked as completed, with no result entered.
CREATE TABLE IF NOT EXISTS academic_record (
  user_id TEXT REFERENCES student(user_id) ON DELETE CASCADE,
  course_id TEXT REFERENCES course(course_id),
  result TEXT CHECK (result IN ('passed', 'failed', 'in-progress', 'unknown')),
  grade TEXT,
  semester TEXT,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completion_year SMALLINT CHECK (completion_year BETWEEN 1 AND 4),
  PRIMARY KEY (user_id, course_id)
);

-- NLP Skill-Gap Analysis
CREATE TABLE IF NOT EXISTS analysis (
  user_id TEXT PRIMARY KEY REFERENCES student(user_id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  required_count INTEGER NOT NULL,
  covered_skills TEXT[] NOT NULL,
  missing_skills TEXT[] NOT NULL,
  evidence_sources JSONB NOT NULL,
  mapping_version TEXT,
  analysis_date TIMESTAMPTZ NOT NULL,
  career_id TEXT NOT NULL REFERENCES career(career_id)
);

CREATE TABLE IF NOT EXISTS nlp_mapping (
  user_id TEXT PRIMARY KEY REFERENCES student(user_id) ON DELETE CASCADE,
  version TEXT,
  input_version TEXT,
  configuration JSONB,
  course_matches JSONB,
  comparisons JSONB,
  career_id TEXT NOT NULL REFERENCES career(career_id)
);

-- Learning Recommendation
CREATE TABLE IF NOT EXISTS learning_plan_item (
  user_id TEXT REFERENCES student(user_id) ON DELETE CASCADE,
  seq_order INTEGER,
  explanation TEXT,
  activity_id TEXT NOT NULL REFERENCES learning_activity(activity_id),
  PRIMARY KEY (user_id, seq_order)
);

-- Dashboard and Progress Tracking
CREATE TABLE IF NOT EXISTS student_activity (
  user_id TEXT REFERENCES student(user_id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES learning_activity(activity_id),
  status TEXT NOT NULL CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, activity_id)
);

CREATE TABLE IF NOT EXISTS progress_snapshot (
  snapshot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  snapshot_date TIMESTAMPTZ NOT NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  covered_count INTEGER,
  reason TEXT,
  user_id TEXT NOT NULL REFERENCES student(user_id) ON DELETE CASCADE,
  career_id TEXT NOT NULL REFERENCES career(career_id)
);
CREATE INDEX IF NOT EXISTS progress_snapshot_user_idx ON progress_snapshot (user_id, snapshot_id);

-- course may be the name of an external activity, so it is not a foreign key.
CREATE TABLE IF NOT EXISTS timetable_session (
  session_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  semester TEXT,
  course TEXT NOT NULL,
  class_group TEXT,
  day TEXT NOT NULL CHECK (day IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  user_id TEXT NOT NULL REFERENCES student(user_id) ON DELETE CASCADE,
  CHECK (start_time < end_time)
);
CREATE INDEX IF NOT EXISTS timetable_session_user_idx ON timetable_session (user_id, session_id);

CREATE TABLE IF NOT EXISTS planning (
  user_id TEXT PRIMARY KEY REFERENCES student(user_id) ON DELETE CASCADE,
  weeks INTEGER NOT NULL CHECK (weeks BETWEEN 1 AND 52),
  other_credits NUMERIC,
  time_blocks JSONB NOT NULL,
  estimates JSONB NOT NULL,
  timetable_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  ready_external TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS learning_history (
  user_id TEXT REFERENCES student(user_id) ON DELETE CASCADE,
  activity_id TEXT REFERENCES learning_activity(activity_id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  completed_at TIMESTAMPTZ,
  removed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, activity_id)
);

CREATE TABLE IF NOT EXISTS career_history (
  user_id TEXT REFERENCES student(user_id) ON DELETE CASCADE,
  career_id TEXT REFERENCES career(career_id),
  ended_at TIMESTAMPTZ NOT NULL,
  activities JSONB NOT NULL,
  plan JSONB NOT NULL,
  plan_generation JSONB,
  PRIMARY KEY (user_id, career_id)
);
