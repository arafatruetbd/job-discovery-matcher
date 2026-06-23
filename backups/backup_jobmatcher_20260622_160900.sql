--
-- PostgreSQL database dump
--

\restrict ZydcnKmkLLxdzLylkfRKTG7yiaiWLYkLZamuqjnPoV1VbPpbht2Btcgh0gJIR1s

-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: AnalysisStatus; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."AnalysisStatus" AS ENUM (
    'PENDING',
    'PROCESSING',
    'COMPLETED',
    'FAILED',
    'NOT_REQUIRED'
);


ALTER TYPE public."AnalysisStatus" OWNER TO jobmatcher;

--
-- Name: CollectorErrorStage; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."CollectorErrorStage" AS ENUM (
    'SOURCE_CONFIGURATION',
    'COLLECTION',
    'PARSING',
    'NORMALIZATION',
    'DEDUPLICATION',
    'PERSISTENCE',
    'ANALYSIS',
    'MATCHING',
    'UNKNOWN'
);


ALTER TYPE public."CollectorErrorStage" OWNER TO jobmatcher;

--
-- Name: CollectorRunStatus; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."CollectorRunStatus" AS ENUM (
    'PENDING',
    'RUNNING',
    'COMPLETED',
    'PARTIAL',
    'FAILED',
    'CANCELLED'
);


ALTER TYPE public."CollectorRunStatus" OWNER TO jobmatcher;

--
-- Name: CollectorTriggerType; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."CollectorTriggerType" AS ENUM (
    'MANUAL',
    'SCHEDULED',
    'RETRY'
);


ALTER TYPE public."CollectorTriggerType" OWNER TO jobmatcher;

--
-- Name: EmploymentType; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."EmploymentType" AS ENUM (
    'FULL_TIME',
    'PART_TIME',
    'WORKING_STUDENT',
    'INTERNSHIP',
    'CONTRACT',
    'TEMPORARY',
    'UNKNOWN'
);


ALTER TYPE public."EmploymentType" OWNER TO jobmatcher;

--
-- Name: GermanFilterPreference; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."GermanFilterPreference" AS ENUM (
    'HIDE_INCOMPATIBLE',
    'SHOW_WITH_WARNING',
    'SHOW_ALL'
);


ALTER TYPE public."GermanFilterPreference" OWNER TO jobmatcher;

--
-- Name: JobSourceType; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."JobSourceType" AS ENUM (
    'GREENHOUSE',
    'LEVER',
    'PERSONIO',
    'COMPANY_CAREER_PAGE'
);


ALTER TYPE public."JobSourceType" OWNER TO jobmatcher;

--
-- Name: LanguageLevel; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."LanguageLevel" AS ENUM (
    'NONE',
    'A1',
    'A2',
    'B1',
    'B2',
    'C1',
    'C2',
    'NATIVE',
    'UNKNOWN'
);


ALTER TYPE public."LanguageLevel" OWNER TO jobmatcher;

--
-- Name: LanguageRequirement; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."LanguageRequirement" AS ENUM (
    'NOT_MENTIONED',
    'OPTIONAL',
    'PREFERRED',
    'REQUIRED'
);


ALTER TYPE public."LanguageRequirement" OWNER TO jobmatcher;

--
-- Name: MatchRecommendation; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."MatchRecommendation" AS ENUM (
    'STRONG_MATCH',
    'GOOD_MATCH',
    'PARTIAL_MATCH',
    'LOW_MATCH',
    'NOT_ANALYZED'
);


ALTER TYPE public."MatchRecommendation" OWNER TO jobmatcher;

--
-- Name: Seniority; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."Seniority" AS ENUM (
    'WORKING_STUDENT',
    'INTERN',
    'JUNIOR',
    'MID',
    'SENIOR',
    'LEAD',
    'MANAGER',
    'UNKNOWN'
);


ALTER TYPE public."Seniority" OWNER TO jobmatcher;

--
-- Name: SkillLevel; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."SkillLevel" AS ENUM (
    'BEGINNER',
    'INTERMEDIATE',
    'ADVANCED',
    'EXPERT'
);


ALTER TYPE public."SkillLevel" OWNER TO jobmatcher;

--
-- Name: WorkAuthorization; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."WorkAuthorization" AS ENUM (
    'AUTHORIZED_GERMANY',
    'STUDENT_RESIDENCE',
    'REQUIRES_SPONSORSHIP',
    'NOT_SPECIFIED'
);


ALTER TYPE public."WorkAuthorization" OWNER TO jobmatcher;

--
-- Name: WorkplaceType; Type: TYPE; Schema: public; Owner: jobmatcher
--

CREATE TYPE public."WorkplaceType" AS ENUM (
    'REMOTE',
    'HYBRID',
    'ONSITE',
    'UNKNOWN'
);


ALTER TYPE public."WorkplaceType" OWNER TO jobmatcher;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO jobmatcher;

--
-- Name: candidate_profiles; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.candidate_profiles (
    id uuid DEFAULT '00000000-0000-0000-0000-000000000001'::uuid NOT NULL,
    profile_version integer DEFAULT 1 NOT NULL,
    display_name character varying(150),
    current_location character varying(255),
    total_years_experience numeric(4,1) NOT NULL,
    german_level public."LanguageLevel" NOT NULL,
    english_level public."LanguageLevel" NOT NULL,
    work_authorization public."WorkAuthorization" NOT NULL,
    target_roles text[] DEFAULT ARRAY[]::text[] NOT NULL,
    preferred_employment_types text[] DEFAULT ARRAY[]::text[] NOT NULL,
    preferred_locations text[] DEFAULT ARRAY[]::text[] NOT NULL,
    preferred_workplace_types text[] DEFAULT ARRAY[]::text[] NOT NULL,
    minimum_match_score smallint NOT NULL,
    german_filter_preference public."GermanFilterPreference" NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_candidate_profiles_fixed_id CHECK ((id = '00000000-0000-0000-0000-000000000001'::uuid)),
    CONSTRAINT ck_candidate_profiles_minimum_match_score CHECK (((minimum_match_score >= 0) AND (minimum_match_score <= 100))),
    CONSTRAINT ck_candidate_profiles_profile_version CHECK ((profile_version >= 1)),
    CONSTRAINT ck_candidate_profiles_total_years_experience CHECK ((total_years_experience >= (0)::numeric))
);


ALTER TABLE public.candidate_profiles OWNER TO jobmatcher;

--
-- Name: collector_run_errors; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.collector_run_errors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    collector_run_id uuid NOT NULL,
    stage public."CollectorErrorStage" NOT NULL,
    error_code character varying(100) NOT NULL,
    message text NOT NULL,
    external_job_id character varying(255),
    source_url text,
    retryable boolean DEFAULT false NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.collector_run_errors OWNER TO jobmatcher;

--
-- Name: collector_runs; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.collector_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid NOT NULL,
    trigger_type public."CollectorTriggerType" NOT NULL,
    status public."CollectorRunStatus" NOT NULL,
    jobs_discovered integer DEFAULT 0 NOT NULL,
    jobs_created integer DEFAULT 0 NOT NULL,
    jobs_updated integer DEFAULT 0 NOT NULL,
    duplicates_detected integer DEFAULT 0 NOT NULL,
    jobs_skipped integer DEFAULT 0 NOT NULL,
    analysis_failures integer DEFAULT 0 NOT NULL,
    retry_count integer DEFAULT 0 NOT NULL,
    started_at timestamp with time zone,
    finished_at timestamp with time zone,
    heartbeat_at timestamp with time zone,
    error_summary text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_collector_runs_analysis_failures CHECK ((analysis_failures >= 0)),
    CONSTRAINT ck_collector_runs_duplicates_detected CHECK ((duplicates_detected >= 0)),
    CONSTRAINT ck_collector_runs_jobs_created CHECK ((jobs_created >= 0)),
    CONSTRAINT ck_collector_runs_jobs_discovered CHECK ((jobs_discovered >= 0)),
    CONSTRAINT ck_collector_runs_jobs_skipped CHECK ((jobs_skipped >= 0)),
    CONSTRAINT ck_collector_runs_jobs_updated CHECK ((jobs_updated >= 0)),
    CONSTRAINT ck_collector_runs_retry_count CHECK ((retry_count >= 0))
);


ALTER TABLE public.collector_runs OWNER TO jobmatcher;

--
-- Name: companies; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.companies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    normalized_name character varying(255) NOT NULL,
    website_url text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.companies OWNER TO jobmatcher;

--
-- Name: job_analyses; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.job_analyses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    status public."AnalysisStatus" NOT NULL,
    required_skills text[] DEFAULT ARRAY[]::text[] NOT NULL,
    preferred_skills text[] DEFAULT ARRAY[]::text[] NOT NULL,
    german_requirement public."LanguageRequirement" NOT NULL,
    german_level public."LanguageLevel",
    english_requirement public."LanguageRequirement" NOT NULL,
    minimum_years_experience numeric(4,1),
    seniority public."Seniority" NOT NULL,
    employment_type public."EmploymentType" NOT NULL,
    workplace_type public."WorkplaceType" NOT NULL,
    education_requirements jsonb DEFAULT '[]'::jsonb NOT NULL,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    confidence numeric(4,3) NOT NULL,
    analysis_schema_version character varying(50) NOT NULL,
    prompt_version character varying(50),
    model_name character varying(150),
    processing_duration_ms integer,
    error_code character varying(100),
    error_message text,
    analyzed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_job_analyses_confidence CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT ck_job_analyses_minimum_years_experience CHECK (((minimum_years_experience IS NULL) OR (minimum_years_experience >= (0)::numeric))),
    CONSTRAINT ck_job_analyses_processing_duration CHECK (((processing_duration_ms IS NULL) OR (processing_duration_ms >= 0)))
);


ALTER TABLE public.job_analyses OWNER TO jobmatcher;

--
-- Name: job_matches; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.job_matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    profile_id uuid,
    overall_score smallint NOT NULL,
    recommendation public."MatchRecommendation" NOT NULL,
    skill_score smallint NOT NULL,
    language_score smallint NOT NULL,
    experience_score smallint NOT NULL,
    role_score smallint NOT NULL,
    employment_type_score smallint NOT NULL,
    location_score smallint NOT NULL,
    work_authorization_score smallint NOT NULL,
    matched_skills text[] DEFAULT ARRAY[]::text[] NOT NULL,
    missing_skills text[] DEFAULT ARRAY[]::text[] NOT NULL,
    strengths text[] DEFAULT ARRAY[]::text[] NOT NULL,
    concerns text[] DEFAULT ARRAY[]::text[] NOT NULL,
    applied_penalties jsonb DEFAULT '[]'::jsonb NOT NULL,
    scoring_version character varying(50) NOT NULL,
    profile_version integer NOT NULL,
    analysis_version character varying(50) NOT NULL,
    is_stale boolean DEFAULT false NOT NULL,
    calculated_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    stale_at timestamp with time zone,
    CONSTRAINT ck_job_matches_employment_type_score CHECK (((employment_type_score >= 0) AND (employment_type_score <= 100))),
    CONSTRAINT ck_job_matches_experience_score CHECK (((experience_score >= 0) AND (experience_score <= 100))),
    CONSTRAINT ck_job_matches_language_score CHECK (((language_score >= 0) AND (language_score <= 100))),
    CONSTRAINT ck_job_matches_location_score CHECK (((location_score >= 0) AND (location_score <= 100))),
    CONSTRAINT ck_job_matches_overall_score CHECK (((overall_score >= 0) AND (overall_score <= 100))),
    CONSTRAINT ck_job_matches_profile_version CHECK ((profile_version >= 1)),
    CONSTRAINT ck_job_matches_role_score CHECK (((role_score >= 0) AND (role_score <= 100))),
    CONSTRAINT ck_job_matches_skill_score CHECK (((skill_score >= 0) AND (skill_score <= 100))),
    CONSTRAINT ck_job_matches_work_authorization_score CHECK (((work_authorization_score >= 0) AND (work_authorization_score <= 100)))
);


ALTER TABLE public.job_matches OWNER TO jobmatcher;

--
-- Name: job_source_references; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.job_source_references (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    source_id uuid NOT NULL,
    external_job_id character varying(255),
    original_url text NOT NULL,
    canonical_url text NOT NULL,
    source_published_at timestamp with time zone,
    source_expires_at timestamp with time zone,
    first_seen_at timestamp with time zone NOT NULL,
    last_seen_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_source_references_seen_range CHECK ((last_seen_at >= first_seen_at))
);


ALTER TABLE public.job_source_references OWNER TO jobmatcher;

--
-- Name: job_sources; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.job_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(150) NOT NULL,
    type public."JobSourceType" NOT NULL,
    base_url text,
    enabled boolean DEFAULT true NOT NULL,
    schedule character varying(100),
    configuration jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_successful_run_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.job_sources OWNER TO jobmatcher;

--
-- Name: jobs; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    title character varying(300) NOT NULL,
    normalized_title character varying(300) NOT NULL,
    location_text character varying(300),
    normalized_location character varying(300),
    description_text text NOT NULL,
    employment_type public."EmploymentType" NOT NULL,
    workplace_type public."WorkplaceType" NOT NULL,
    salary_min numeric(12,2),
    salary_max numeric(12,2),
    currency character(3),
    published_at timestamp with time zone,
    expires_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    content_hash character varying(64) NOT NULL,
    first_collected_at timestamp with time zone NOT NULL,
    last_collected_at timestamp with time zone NOT NULL,
    saved_at timestamp with time zone,
    hidden_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_jobs_collected_range CHECK ((last_collected_at >= first_collected_at)),
    CONSTRAINT ck_jobs_salary_max CHECK (((salary_max IS NULL) OR (salary_max >= (0)::numeric))),
    CONSTRAINT ck_jobs_salary_min CHECK (((salary_min IS NULL) OR (salary_min >= (0)::numeric))),
    CONSTRAINT ck_jobs_salary_range CHECK (((salary_min IS NULL) OR (salary_max IS NULL) OR (salary_max >= salary_min)))
);


ALTER TABLE public.jobs OWNER TO jobmatcher;

--
-- Name: profile_skills; Type: TABLE; Schema: public; Owner: jobmatcher
--

CREATE TABLE public.profile_skills (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    normalized_name character varying(150) NOT NULL,
    display_name character varying(150) NOT NULL,
    level public."SkillLevel" NOT NULL,
    years_experience numeric(4,1),
    priority smallint NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_profile_skills_priority CHECK (((priority >= 1) AND (priority <= 5))),
    CONSTRAINT ck_profile_skills_years_experience CHECK (((years_experience IS NULL) OR (years_experience >= (0)::numeric)))
);


ALTER TABLE public.profile_skills OWNER TO jobmatcher;

--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
db74e778-9736-4e47-8b4c-e55f903e2d55	54a6c5ec1ee074fd69d0b76489441a2aeb3712f63cedf90b8db64466721fd29c	2026-06-22 00:52:01.571604+00	20260621152000_phase_1_database_foundation	\N	\N	2026-06-22 00:52:01.032379+00	1
ecdcf240-5ed0-4502-b35a-af2053111766	fe89adcb9b136ffa04ab48e54e3ec86bd03eadbe43ecbea0a3efb9f02d7a53b7	2026-06-22 00:52:01.60985+00	20260621165000_phase_2_profile_reset_keeps_matches	\N	\N	2026-06-22 00:52:01.578126+00	1
\.


--
-- Data for Name: candidate_profiles; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.candidate_profiles (id, profile_version, display_name, current_location, total_years_experience, german_level, english_level, work_authorization, target_roles, preferred_employment_types, preferred_locations, preferred_workplace_types, minimum_match_score, german_filter_preference, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: collector_run_errors; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.collector_run_errors (id, collector_run_id, stage, error_code, message, external_job_id, source_url, retryable, details, created_at) FROM stdin;
\.


--
-- Data for Name: collector_runs; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.collector_runs (id, source_id, trigger_type, status, jobs_discovered, jobs_created, jobs_updated, duplicates_detected, jobs_skipped, analysis_failures, retry_count, started_at, finished_at, heartbeat_at, error_summary, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: companies; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.companies (id, name, normalized_name, website_url, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: job_analyses; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.job_analyses (id, job_id, status, required_skills, preferred_skills, german_requirement, german_level, english_requirement, minimum_years_experience, seniority, employment_type, workplace_type, education_requirements, evidence, confidence, analysis_schema_version, prompt_version, model_name, processing_duration_ms, error_code, error_message, analyzed_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: job_matches; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.job_matches (id, job_id, profile_id, overall_score, recommendation, skill_score, language_score, experience_score, role_score, employment_type_score, location_score, work_authorization_score, matched_skills, missing_skills, strengths, concerns, applied_penalties, scoring_version, profile_version, analysis_version, is_stale, calculated_at, created_at, updated_at, stale_at) FROM stdin;
\.


--
-- Data for Name: job_source_references; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.job_source_references (id, job_id, source_id, external_job_id, original_url, canonical_url, source_published_at, source_expires_at, first_seen_at, last_seen_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: job_sources; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.job_sources (id, name, type, base_url, enabled, schedule, configuration, last_successful_run_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: jobs; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.jobs (id, company_id, title, normalized_title, location_text, normalized_location, description_text, employment_type, workplace_type, salary_min, salary_max, currency, published_at, expires_at, is_active, content_hash, first_collected_at, last_collected_at, saved_at, hidden_at, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: profile_skills; Type: TABLE DATA; Schema: public; Owner: jobmatcher
--

COPY public.profile_skills (id, profile_id, normalized_name, display_name, level, years_experience, priority, created_at, updated_at) FROM stdin;
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: candidate_profiles candidate_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.candidate_profiles
    ADD CONSTRAINT candidate_profiles_pkey PRIMARY KEY (id);


--
-- Name: collector_run_errors collector_run_errors_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.collector_run_errors
    ADD CONSTRAINT collector_run_errors_pkey PRIMARY KEY (id);


--
-- Name: collector_runs collector_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.collector_runs
    ADD CONSTRAINT collector_runs_pkey PRIMARY KEY (id);


--
-- Name: companies companies_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);


--
-- Name: job_analyses job_analyses_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_analyses
    ADD CONSTRAINT job_analyses_pkey PRIMARY KEY (id);


--
-- Name: job_matches job_matches_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_matches
    ADD CONSTRAINT job_matches_pkey PRIMARY KEY (id);


--
-- Name: job_source_references job_source_references_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_source_references
    ADD CONSTRAINT job_source_references_pkey PRIMARY KEY (id);


--
-- Name: job_sources job_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_sources
    ADD CONSTRAINT job_sources_pkey PRIMARY KEY (id);


--
-- Name: jobs jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);


--
-- Name: profile_skills profile_skills_pkey; Type: CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.profile_skills
    ADD CONSTRAINT profile_skills_pkey PRIMARY KEY (id);


--
-- Name: ix_collector_run_errors_run; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_collector_run_errors_run ON public.collector_run_errors USING btree (collector_run_id, created_at);


--
-- Name: ix_collector_runs_source_created; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_collector_runs_source_created ON public.collector_runs USING btree (source_id, created_at DESC);


--
-- Name: ix_collector_runs_status; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_collector_runs_status ON public.collector_runs USING btree (status, created_at);


--
-- Name: ix_job_analyses_status; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_job_analyses_status ON public.job_analyses USING btree (status);


--
-- Name: ix_job_matches_dashboard; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_job_matches_dashboard ON public.job_matches USING btree (is_stale, recommendation, overall_score DESC);


--
-- Name: ix_job_matches_score; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_job_matches_score ON public.job_matches USING btree (overall_score DESC);


--
-- Name: ix_job_sources_enabled_schedule; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_job_sources_enabled_schedule ON public.job_sources USING btree (enabled, schedule);


--
-- Name: ix_jobs_active_score_query; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_jobs_active_score_query ON public.jobs USING btree (is_active, hidden_at, published_at DESC);


--
-- Name: ix_jobs_company_title_location; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_jobs_company_title_location ON public.jobs USING btree (company_id, normalized_title, normalized_location);


--
-- Name: ix_jobs_hidden; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_jobs_hidden ON public.jobs USING btree (hidden_at) WHERE (hidden_at IS NOT NULL);


--
-- Name: ix_jobs_last_collected; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_jobs_last_collected ON public.jobs USING btree (last_collected_at DESC);


--
-- Name: ix_jobs_saved; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_jobs_saved ON public.jobs USING btree (saved_at) WHERE (saved_at IS NOT NULL);


--
-- Name: ix_source_reference_job; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE INDEX ix_source_reference_job ON public.job_source_references USING btree (job_id);


--
-- Name: ux_collector_runs_active_source; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_collector_runs_active_source ON public.collector_runs USING btree (source_id) WHERE (status = ANY (ARRAY['PENDING'::public."CollectorRunStatus", 'RUNNING'::public."CollectorRunStatus"]));


--
-- Name: ux_companies_normalized_name; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_companies_normalized_name ON public.companies USING btree (normalized_name);


--
-- Name: ux_job_analyses_job; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_job_analyses_job ON public.job_analyses USING btree (job_id);


--
-- Name: ux_job_matches_job_profile; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_job_matches_job_profile ON public.job_matches USING btree (job_id, profile_id);


--
-- Name: ux_job_sources_name; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_job_sources_name ON public.job_sources USING btree (name);


--
-- Name: ux_profile_skills_profile_name; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_profile_skills_profile_name ON public.profile_skills USING btree (profile_id, normalized_name);


--
-- Name: ux_source_reference_external; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_source_reference_external ON public.job_source_references USING btree (source_id, external_job_id) WHERE (external_job_id IS NOT NULL);


--
-- Name: ux_source_reference_url; Type: INDEX; Schema: public; Owner: jobmatcher
--

CREATE UNIQUE INDEX ux_source_reference_url ON public.job_source_references USING btree (source_id, canonical_url);


--
-- Name: collector_run_errors fk_collector_run_errors_run; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.collector_run_errors
    ADD CONSTRAINT fk_collector_run_errors_run FOREIGN KEY (collector_run_id) REFERENCES public.collector_runs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: collector_runs fk_collector_runs_source; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.collector_runs
    ADD CONSTRAINT fk_collector_runs_source FOREIGN KEY (source_id) REFERENCES public.job_sources(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: job_analyses fk_job_analyses_job; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_analyses
    ADD CONSTRAINT fk_job_analyses_job FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: job_matches fk_job_matches_job; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_matches
    ADD CONSTRAINT fk_job_matches_job FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: job_matches fk_job_matches_profile; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_matches
    ADD CONSTRAINT fk_job_matches_profile FOREIGN KEY (profile_id) REFERENCES public.candidate_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: jobs fk_jobs_company; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT fk_jobs_company FOREIGN KEY (company_id) REFERENCES public.companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: profile_skills fk_profile_skills_profile; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.profile_skills
    ADD CONSTRAINT fk_profile_skills_profile FOREIGN KEY (profile_id) REFERENCES public.candidate_profiles(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: job_source_references fk_source_references_job; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_source_references
    ADD CONSTRAINT fk_source_references_job FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: job_source_references fk_source_references_source; Type: FK CONSTRAINT; Schema: public; Owner: jobmatcher
--

ALTER TABLE ONLY public.job_source_references
    ADD CONSTRAINT fk_source_references_source FOREIGN KEY (source_id) REFERENCES public.job_sources(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict ZydcnKmkLLxdzLylkfRKTG7yiaiWLYkLZamuqjnPoV1VbPpbht2Btcgh0gJIR1s

