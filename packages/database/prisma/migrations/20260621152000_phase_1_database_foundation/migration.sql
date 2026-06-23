CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE "LanguageLevel" AS ENUM ('NONE', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'NATIVE', 'UNKNOWN');
CREATE TYPE "LanguageRequirement" AS ENUM ('NOT_MENTIONED', 'OPTIONAL', 'PREFERRED', 'REQUIRED');
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'WORKING_STUDENT', 'INTERNSHIP', 'CONTRACT', 'TEMPORARY', 'UNKNOWN');
CREATE TYPE "WorkplaceType" AS ENUM ('REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN');
CREATE TYPE "SkillLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');
CREATE TYPE "WorkAuthorization" AS ENUM ('AUTHORIZED_GERMANY', 'STUDENT_RESIDENCE', 'REQUIRES_SPONSORSHIP', 'NOT_SPECIFIED');
CREATE TYPE "GermanFilterPreference" AS ENUM ('HIDE_INCOMPATIBLE', 'SHOW_WITH_WARNING', 'SHOW_ALL');
CREATE TYPE "JobSourceType" AS ENUM ('GREENHOUSE', 'LEVER', 'PERSONIO', 'COMPANY_CAREER_PAGE');
CREATE TYPE "AnalysisStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'NOT_REQUIRED');
CREATE TYPE "Seniority" AS ENUM ('WORKING_STUDENT', 'INTERN', 'JUNIOR', 'MID', 'SENIOR', 'LEAD', 'MANAGER', 'UNKNOWN');
CREATE TYPE "MatchRecommendation" AS ENUM ('STRONG_MATCH', 'GOOD_MATCH', 'PARTIAL_MATCH', 'LOW_MATCH', 'NOT_ANALYZED');
CREATE TYPE "CollectorRunStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED');
CREATE TYPE "CollectorTriggerType" AS ENUM ('MANUAL', 'SCHEDULED', 'RETRY');
CREATE TYPE "CollectorErrorStage" AS ENUM ('SOURCE_CONFIGURATION', 'COLLECTION', 'PARSING', 'NORMALIZATION', 'DEDUPLICATION', 'PERSISTENCE', 'ANALYSIS', 'MATCHING', 'UNKNOWN');

CREATE TABLE candidate_profiles (
  id UUID PRIMARY KEY DEFAULT '00000000-0000-0000-0000-000000000001',
  profile_version INTEGER NOT NULL DEFAULT 1,
  display_name VARCHAR(150),
  current_location VARCHAR(255),
  total_years_experience NUMERIC(4,1) NOT NULL,
  german_level "LanguageLevel" NOT NULL,
  english_level "LanguageLevel" NOT NULL,
  work_authorization "WorkAuthorization" NOT NULL,
  target_roles TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preferred_employment_types TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preferred_locations TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preferred_workplace_types TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  minimum_match_score SMALLINT NOT NULL,
  german_filter_preference "GermanFilterPreference" NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_candidate_profiles_fixed_id CHECK (id = '00000000-0000-0000-0000-000000000001'),
  CONSTRAINT ck_candidate_profiles_profile_version CHECK (profile_version >= 1),
  CONSTRAINT ck_candidate_profiles_total_years_experience CHECK (total_years_experience >= 0),
  CONSTRAINT ck_candidate_profiles_minimum_match_score CHECK (minimum_match_score BETWEEN 0 AND 100)
);

CREATE TABLE profile_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL,
  normalized_name VARCHAR(150) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  level "SkillLevel" NOT NULL,
  years_experience NUMERIC(4,1),
  priority SMALLINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_skills_profile FOREIGN KEY (profile_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ck_profile_skills_years_experience CHECK (years_experience IS NULL OR years_experience >= 0),
  CONSTRAINT ck_profile_skills_priority CHECK (priority BETWEEN 1 AND 5)
);

CREATE TABLE job_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  type "JobSourceType" NOT NULL,
  base_url TEXT,
  enabled BOOLEAN NOT NULL DEFAULT true,
  schedule VARCHAR(100),
  configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
  last_successful_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  normalized_name VARCHAR(255) NOT NULL,
  website_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  title VARCHAR(300) NOT NULL,
  normalized_title VARCHAR(300) NOT NULL,
  location_text VARCHAR(300),
  normalized_location VARCHAR(300),
  description_text TEXT NOT NULL,
  employment_type "EmploymentType" NOT NULL,
  workplace_type "WorkplaceType" NOT NULL,
  salary_min NUMERIC(12,2),
  salary_max NUMERIC(12,2),
  currency CHAR(3),
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  content_hash VARCHAR(64) NOT NULL,
  first_collected_at TIMESTAMPTZ NOT NULL,
  last_collected_at TIMESTAMPTZ NOT NULL,
  saved_at TIMESTAMPTZ,
  hidden_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_jobs_company FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT ck_jobs_salary_min CHECK (salary_min IS NULL OR salary_min >= 0),
  CONSTRAINT ck_jobs_salary_max CHECK (salary_max IS NULL OR salary_max >= 0),
  CONSTRAINT ck_jobs_salary_range CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min),
  CONSTRAINT ck_jobs_collected_range CHECK (last_collected_at >= first_collected_at)
);

CREATE TABLE job_source_references (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL,
  source_id UUID NOT NULL,
  external_job_id VARCHAR(255),
  original_url TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  source_published_at TIMESTAMPTZ,
  source_expires_at TIMESTAMPTZ,
  first_seen_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_source_references_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_source_references_source FOREIGN KEY (source_id) REFERENCES job_sources(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT ck_source_references_seen_range CHECK (last_seen_at >= first_seen_at)
);

CREATE TABLE job_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL,
  status "AnalysisStatus" NOT NULL,
  required_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preferred_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  german_requirement "LanguageRequirement" NOT NULL,
  german_level "LanguageLevel",
  english_requirement "LanguageRequirement" NOT NULL,
  minimum_years_experience NUMERIC(4,1),
  seniority "Seniority" NOT NULL,
  employment_type "EmploymentType" NOT NULL,
  workplace_type "WorkplaceType" NOT NULL,
  education_requirements JSONB NOT NULL DEFAULT '[]'::JSONB,
  evidence JSONB NOT NULL DEFAULT '{}'::JSONB,
  confidence NUMERIC(4,3) NOT NULL,
  analysis_schema_version VARCHAR(50) NOT NULL,
  prompt_version VARCHAR(50),
  model_name VARCHAR(150),
  processing_duration_ms INTEGER,
  error_code VARCHAR(100),
  error_message TEXT,
  analyzed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_job_analyses_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ck_job_analyses_confidence CHECK (confidence BETWEEN 0 AND 1),
  CONSTRAINT ck_job_analyses_minimum_years_experience CHECK (minimum_years_experience IS NULL OR minimum_years_experience >= 0),
  CONSTRAINT ck_job_analyses_processing_duration CHECK (processing_duration_ms IS NULL OR processing_duration_ms >= 0)
);

CREATE TABLE job_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL,
  profile_id UUID NOT NULL,
  overall_score SMALLINT NOT NULL,
  recommendation "MatchRecommendation" NOT NULL,
  skill_score SMALLINT NOT NULL,
  language_score SMALLINT NOT NULL,
  experience_score SMALLINT NOT NULL,
  role_score SMALLINT NOT NULL,
  employment_type_score SMALLINT NOT NULL,
  location_score SMALLINT NOT NULL,
  work_authorization_score SMALLINT NOT NULL,
  matched_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  missing_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  strengths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  concerns TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  applied_penalties JSONB NOT NULL DEFAULT '[]'::JSONB,
  scoring_version VARCHAR(50) NOT NULL,
  profile_version INTEGER NOT NULL,
  analysis_version VARCHAR(50) NOT NULL,
  is_stale BOOLEAN NOT NULL DEFAULT false,
  calculated_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_job_matches_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_job_matches_profile FOREIGN KEY (profile_id) REFERENCES candidate_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT ck_job_matches_overall_score CHECK (overall_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_skill_score CHECK (skill_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_language_score CHECK (language_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_experience_score CHECK (experience_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_role_score CHECK (role_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_employment_type_score CHECK (employment_type_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_location_score CHECK (location_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_work_authorization_score CHECK (work_authorization_score BETWEEN 0 AND 100),
  CONSTRAINT ck_job_matches_profile_version CHECK (profile_version >= 1)
);

CREATE TABLE collector_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID NOT NULL,
  trigger_type "CollectorTriggerType" NOT NULL,
  status "CollectorRunStatus" NOT NULL,
  jobs_discovered INTEGER NOT NULL DEFAULT 0,
  jobs_created INTEGER NOT NULL DEFAULT 0,
  jobs_updated INTEGER NOT NULL DEFAULT 0,
  duplicates_detected INTEGER NOT NULL DEFAULT 0,
  jobs_skipped INTEGER NOT NULL DEFAULT 0,
  analysis_failures INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  heartbeat_at TIMESTAMPTZ,
  error_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_collector_runs_source FOREIGN KEY (source_id) REFERENCES job_sources(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT ck_collector_runs_jobs_discovered CHECK (jobs_discovered >= 0),
  CONSTRAINT ck_collector_runs_jobs_created CHECK (jobs_created >= 0),
  CONSTRAINT ck_collector_runs_jobs_updated CHECK (jobs_updated >= 0),
  CONSTRAINT ck_collector_runs_duplicates_detected CHECK (duplicates_detected >= 0),
  CONSTRAINT ck_collector_runs_jobs_skipped CHECK (jobs_skipped >= 0),
  CONSTRAINT ck_collector_runs_analysis_failures CHECK (analysis_failures >= 0),
  CONSTRAINT ck_collector_runs_retry_count CHECK (retry_count >= 0)
);

CREATE TABLE collector_run_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_run_id UUID NOT NULL,
  stage "CollectorErrorStage" NOT NULL,
  error_code VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  external_job_id VARCHAR(255),
  source_url TEXT,
  retryable BOOLEAN NOT NULL DEFAULT false,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_collector_run_errors_run FOREIGN KEY (collector_run_id) REFERENCES collector_runs(id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX ux_profile_skills_profile_name
ON profile_skills(profile_id, normalized_name);

CREATE UNIQUE INDEX ux_job_sources_name
ON job_sources(name);

CREATE INDEX ix_job_sources_enabled_schedule
ON job_sources(enabled, schedule);

CREATE UNIQUE INDEX ux_companies_normalized_name
ON companies(normalized_name);

CREATE INDEX ix_jobs_active_score_query
ON jobs(is_active, hidden_at, published_at DESC);

CREATE INDEX ix_jobs_company_title_location
ON jobs(company_id, normalized_title, normalized_location);

CREATE INDEX ix_jobs_last_collected
ON jobs(last_collected_at DESC);

CREATE INDEX ix_jobs_saved
ON jobs(saved_at)
WHERE saved_at IS NOT NULL;

CREATE INDEX ix_jobs_hidden
ON jobs(hidden_at)
WHERE hidden_at IS NOT NULL;

CREATE UNIQUE INDEX ux_source_reference_external
ON job_source_references(source_id, external_job_id)
WHERE external_job_id IS NOT NULL;

CREATE UNIQUE INDEX ux_source_reference_url
ON job_source_references(source_id, canonical_url);

CREATE INDEX ix_source_reference_job
ON job_source_references(job_id);

CREATE UNIQUE INDEX ux_job_analyses_job
ON job_analyses(job_id);

CREATE INDEX ix_job_analyses_status
ON job_analyses(status);

CREATE UNIQUE INDEX ux_job_matches_job_profile
ON job_matches(job_id, profile_id);

CREATE INDEX ix_job_matches_dashboard
ON job_matches(is_stale, recommendation, overall_score DESC);

CREATE INDEX ix_job_matches_score
ON job_matches(overall_score DESC);

CREATE INDEX ix_collector_runs_source_created
ON collector_runs(source_id, created_at DESC);

CREATE INDEX ix_collector_runs_status
ON collector_runs(status, created_at);

CREATE UNIQUE INDEX ux_collector_runs_active_source
ON collector_runs(source_id)
WHERE status IN ('PENDING', 'RUNNING');

CREATE INDEX ix_collector_run_errors_run
ON collector_run_errors(collector_run_id, created_at);
