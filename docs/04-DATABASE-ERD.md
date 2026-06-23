# Database ERD

**Project:** Job Discovery Matcher  
**Document:** `04-DATABASE-ERD.md`  
**Version:** 1.0  
**Status:** Approved database baseline  
**Audience:** AI coding agents, developers, and reviewers  
**Database:** PostgreSQL  
**ORM:** Prisma  
**Scope:** Single-user personal application

---

## 1. Purpose

This document defines the relational data model for Job Discovery Matcher.

The database must support:

```text
one candidate profile
→ multiple configured job sources
→ collection-run tracking
→ canonical jobs
→ multiple source references per job
→ structured job analysis
→ deterministic job matches
→ saved and hidden job states
```

The model intentionally excludes:

- users;
- roles;
- permissions;
- notifications;
- application tracking;
- browser-extension data;
- billing;
- teams;
- administrator-specific entities.

---

## 2. Design Principles

### 2.1 Single-user design

The database stores one active candidate profile.

Do not add `user_id`, tenant IDs, organizations, or ownership tables unless multi-user support is explicitly approved later.

### 2.2 Canonical job model

A job may appear on more than one source.

The database should store:

```text
one canonical job
+
one or more source references
```

This avoids showing duplicate jobs while preserving each original source URL.

### 2.3 Deterministic matching

A job match must record enough version information to reproduce and invalidate the result.

### 2.4 Idempotent collection

Repeated collection of unchanged jobs must update existing records rather than create duplicates.

### 2.5 Minimal history

The schema stores the current canonical job, current analysis, and current match.

Detailed version-history tables are not required for the initial release.

### 2.6 Soft state for saved and hidden jobs

Because the system has one user, saved and hidden states are stored directly on the canonical `jobs` record.

---

## 3. Entity Overview

The initial schema contains these entities:

```text
candidate_profiles
profile_skills
job_sources
companies
jobs
job_source_references
job_analyses
job_matches
collector_runs
collector_run_errors
```

---

## 4. High-Level Relationships

```mermaid
erDiagram
    CANDIDATE_PROFILE ||--o{ PROFILE_SKILL : contains

    COMPANY ||--o{ JOB : owns
    JOB ||--o{ JOB_SOURCE_REFERENCE : appears_on
    JOB_SOURCE ||--o{ JOB_SOURCE_REFERENCE : provides

    JOB ||--o| JOB_ANALYSIS : has
    CANDIDATE_PROFILE ||--o{ JOB_MATCH : produces
    JOB ||--o| JOB_MATCH : receives

    JOB_SOURCE ||--o{ COLLECTOR_RUN : executes
    COLLECTOR_RUN ||--o{ COLLECTOR_RUN_ERROR : records

    CANDIDATE_PROFILE {
        uuid id PK
        integer profile_version
        string display_name
        string current_location
        decimal total_years_experience
        string german_level
        string english_level
        string work_authorization
        string[] target_roles
        string[] preferred_employment_types
        string[] preferred_locations
        string[] preferred_workplace_types
        integer minimum_match_score
        string german_filter_preference
        datetime created_at
        datetime updated_at
    }

    PROFILE_SKILL {
        uuid id PK
        uuid profile_id FK
        string normalized_name
        string display_name
        string level
        decimal years_experience
        integer priority
        datetime created_at
        datetime updated_at
    }

    JOB_SOURCE {
        uuid id PK
        string name
        string type
        string base_url
        boolean enabled
        string schedule
        json configuration
        datetime last_successful_run_at
        datetime created_at
        datetime updated_at
    }

    COMPANY {
        uuid id PK
        string name
        string normalized_name
        string website_url
        datetime created_at
        datetime updated_at
    }

    JOB {
        uuid id PK
        uuid company_id FK
        string title
        string normalized_title
        string location_text
        string normalized_location
        text description_text
        string employment_type
        string workplace_type
        decimal salary_min
        decimal salary_max
        string currency
        datetime published_at
        datetime expires_at
        boolean is_active
        string content_hash
        datetime first_collected_at
        datetime last_collected_at
        datetime saved_at
        datetime hidden_at
        datetime created_at
        datetime updated_at
    }

    JOB_SOURCE_REFERENCE {
        uuid id PK
        uuid job_id FK
        uuid source_id FK
        string external_job_id
        string original_url
        string canonical_url
        datetime source_published_at
        datetime source_expires_at
        datetime first_seen_at
        datetime last_seen_at
        datetime created_at
        datetime updated_at
    }

    JOB_ANALYSIS {
        uuid id PK
        uuid job_id FK
        string status
        string[] required_skills
        string[] preferred_skills
        string german_requirement
        string german_level
        string english_requirement
        decimal minimum_years_experience
        string seniority
        string employment_type
        string workplace_type
        json education_requirements
        json evidence
        decimal confidence
        string analysis_schema_version
        string prompt_version
        string model_name
        integer processing_duration_ms
        string error_code
        text error_message
        datetime analyzed_at
        datetime created_at
        datetime updated_at
    }

    JOB_MATCH {
        uuid id PK
        uuid job_id FK
        uuid profile_id FK
        integer overall_score
        string recommendation
        integer skill_score
        integer language_score
        integer experience_score
        integer role_score
        integer employment_type_score
        integer location_score
        integer work_authorization_score
        string[] matched_skills
        string[] missing_skills
        string[] strengths
        string[] concerns
        json applied_penalties
        string scoring_version
        integer profile_version
        string analysis_version
        boolean is_stale
        datetime calculated_at
        datetime created_at
        datetime updated_at
    }

    COLLECTOR_RUN {
        uuid id PK
        uuid source_id FK
        string trigger_type
        string status
        integer jobs_discovered
        integer jobs_created
        integer jobs_updated
        integer duplicates_detected
        integer jobs_skipped
        integer analysis_failures
        integer retry_count
        datetime started_at
        datetime finished_at
        datetime heartbeat_at
        text error_summary
        datetime created_at
        datetime updated_at
    }

    COLLECTOR_RUN_ERROR {
        uuid id PK
        uuid collector_run_id FK
        string stage
        string error_code
        text message
        string external_job_id
        string source_url
        boolean retryable
        json details
        datetime created_at
    }
```

---

## 5. Table Specifications

# 5.1 `candidate_profiles`

Stores the one active candidate profile used for all matching.

### Columns

| Column                       | Type         | Nullable | Description                                   |
| ---------------------------- | ------------ | -------: | --------------------------------------------- |
| `id`                         | UUID         |       No | Primary key                                   |
| `profile_version`            | INTEGER      |       No | Increments after matching-relevant changes    |
| `display_name`               | VARCHAR(150) |      Yes | Personal display name                         |
| `current_location`           | VARCHAR(255) |      Yes | Current city or region                        |
| `total_years_experience`     | NUMERIC(4,1) |       No | Total professional experience                 |
| `german_level`               | ENUM         |       No | Candidate German level                        |
| `english_level`              | ENUM         |       No | Candidate English level                       |
| `work_authorization`         | ENUM         |       No | Matching category, not legal-document storage |
| `target_roles`               | TEXT[]       |       No | Normalized preferred role names               |
| `preferred_employment_types` | TEXT[]       |       No | Working Student, Full-Time, etc.              |
| `preferred_locations`        | TEXT[]       |       No | Preferred cities, regions, or remote scope    |
| `preferred_workplace_types`  | TEXT[]       |       No | Remote, Hybrid, On-site                       |
| `minimum_match_score`        | SMALLINT     |       No | Dashboard minimum score preference            |
| `german_filter_preference`   | ENUM         |       No | Hide, warn, or show incompatible German jobs  |
| `created_at`                 | TIMESTAMPTZ  |       No | Creation time                                 |
| `updated_at`                 | TIMESTAMPTZ  |       No | Last update                                   |

### Constraints

```text
Only one candidate_profiles row may exist.
profile_version >= 1
total_years_experience >= 0
minimum_match_score BETWEEN 0 AND 100
```

### Single-profile enforcement

The application layer must upsert the known profile row.

Recommended fixed identifier:

```text
00000000-0000-0000-0000-000000000001
```

A database trigger is not required.

The application must not create a second profile row.

### Reset behaviour

Resetting the profile may either:

1. delete the profile and all profile skills; or
2. clear matching fields and mark the profile incomplete.

Recommended initial behaviour:

```text
delete candidate profile
→ cascade-delete profile skills and job matches
→ keep jobs and analyses
→ disable matching until a new profile is created
```

---

# 5.2 `profile_skills`

Stores structured candidate skills.

### Columns

| Column             | Type         | Nullable | Description                     |
| ------------------ | ------------ | -------: | ------------------------------- |
| `id`               | UUID         |       No | Primary key                     |
| `profile_id`       | UUID         |       No | FK to candidate profile         |
| `normalized_name`  | VARCHAR(150) |       No | Lowercased canonical skill name |
| `display_name`     | VARCHAR(150) |       No | UI display name                 |
| `level`            | ENUM         |       No | Candidate skill level           |
| `years_experience` | NUMERIC(4,1) |      Yes | Years using the skill           |
| `priority`         | SMALLINT     |       No | Matching importance             |
| `created_at`       | TIMESTAMPTZ  |       No | Creation time                   |
| `updated_at`       | TIMESTAMPTZ  |       No | Last update                     |

### Constraints

```text
UNIQUE(profile_id, normalized_name)
years_experience >= 0
priority BETWEEN 1 AND 5
```

### Example priorities

```text
5 = core target skill
3 = useful supporting skill
1 = low-priority skill
```

---

# 5.3 `job_sources`

Stores configured collectors.

### Columns

| Column                   | Type         | Nullable | Description                         |
| ------------------------ | ------------ | -------: | ----------------------------------- |
| `id`                     | UUID         |       No | Primary key                         |
| `name`                   | VARCHAR(150) |       No | Human-readable source name          |
| `type`                   | ENUM         |       No | Collector implementation type       |
| `base_url`               | TEXT         |      Yes | Source endpoint or career page URL  |
| `enabled`                | BOOLEAN      |       No | Whether source can run              |
| `schedule`               | VARCHAR(100) |      Yes | Cron expression                     |
| `configuration`          | JSONB        |       No | Non-secret source-specific settings |
| `last_successful_run_at` | TIMESTAMPTZ  |      Yes | Operational information             |
| `created_at`             | TIMESTAMPTZ  |       No | Creation time                       |
| `updated_at`             | TIMESTAMPTZ  |       No | Last update                         |

### Constraints

```text
UNIQUE(name)
```

### Secret-handling rule

Do not store API keys, passwords, cookies, or access tokens in `configuration`.

Use environment variables for secrets.

### Example source types

```text
GREENHOUSE
LEVER
PERSONIO
COMPANY_CAREER_PAGE
```

Do not create source types for collectors that are not implemented.

---

# 5.4 `companies`

Stores normalized company identities.

### Columns

| Column            | Type         | Nullable | Description                   |
| ----------------- | ------------ | -------: | ----------------------------- |
| `id`              | UUID         |       No | Primary key                   |
| `name`            | VARCHAR(255) |       No | Display name                  |
| `normalized_name` | VARCHAR(255) |       No | Canonical deduplication value |
| `website_url`     | TEXT         |      Yes | Company website               |
| `created_at`      | TIMESTAMPTZ  |       No | Creation time                 |
| `updated_at`      | TIMESTAMPTZ  |       No | Last update                   |

### Constraints

```text
UNIQUE(normalized_name)
```

### Normalization examples

```text
"Example GmbH"     → "example"
"Example GMBH"     → "example"
"Example Germany"  → "example germany"
```

Legal suffix removal must be conservative.

Do not merge companies only because their names are similar.

---

# 5.5 `jobs`

Stores one canonical representation of a job.

### Columns

| Column                | Type          | Nullable | Description                          |
| --------------------- | ------------- | -------: | ------------------------------------ |
| `id`                  | UUID          |       No | Primary key                          |
| `company_id`          | UUID          |       No | FK to company                        |
| `title`               | VARCHAR(300)  |       No | Display title                        |
| `normalized_title`    | VARCHAR(300)  |       No | Canonical title                      |
| `location_text`       | VARCHAR(300)  |      Yes | Original normalized display location |
| `normalized_location` | VARCHAR(300)  |      Yes | Search/deduplication location        |
| `description_text`    | TEXT          |       No | Sanitized plain-text description     |
| `employment_type`     | ENUM          |       No | Normalized job type                  |
| `workplace_type`      | ENUM          |       No | Remote, Hybrid, On-site, Unknown     |
| `salary_min`          | NUMERIC(12,2) |      Yes | Normalized minimum salary            |
| `salary_max`          | NUMERIC(12,2) |      Yes | Normalized maximum salary            |
| `currency`            | CHAR(3)       |      Yes | ISO currency code                    |
| `published_at`        | TIMESTAMPTZ   |      Yes | Preferred canonical publication date |
| `expires_at`          | TIMESTAMPTZ   |      Yes | Preferred canonical expiry date      |
| `is_active`           | BOOLEAN       |       No | Current job availability             |
| `content_hash`        | VARCHAR(64)   |       No | Hash of matching-relevant content    |
| `first_collected_at`  | TIMESTAMPTZ   |       No | First observation                    |
| `last_collected_at`   | TIMESTAMPTZ   |       No | Most recent observation              |
| `saved_at`            | TIMESTAMPTZ   |      Yes | Non-null means saved                 |
| `hidden_at`           | TIMESTAMPTZ   |      Yes | Non-null means hidden                |
| `created_at`          | TIMESTAMPTZ   |       No | Creation time                        |
| `updated_at`          | TIMESTAMPTZ   |       No | Last update                          |

### Constraints

```text
salary_min >= 0
salary_max >= 0
salary_max >= salary_min when both exist
last_collected_at >= first_collected_at
```

### Saved and hidden state

For the single-user scope:

```text
saved_at IS NOT NULL  → Saved
hidden_at IS NOT NULL → Hidden
```

A job may be both saved and hidden.

This is intentional:

- Saved indicates interest.
- Hidden controls default result visibility.

### Canonical job uniqueness

Do not add one global `UNIQUE(company_id, normalized_title, normalized_location)` constraint.

Different jobs may legitimately have the same company, title, and location.

Deduplication should use service logic plus source references.

---

# 5.6 `job_source_references`

Maps canonical jobs to source-specific listings.

This table is essential for multi-source deduplication.

### Columns

| Column                | Type         | Nullable | Description                 |
| --------------------- | ------------ | -------: | --------------------------- |
| `id`                  | UUID         |       No | Primary key                 |
| `job_id`              | UUID         |       No | FK to canonical job         |
| `source_id`           | UUID         |       No | FK to job source            |
| `external_job_id`     | VARCHAR(255) |      Yes | Provider job identifier     |
| `original_url`        | TEXT         |       No | Collected source URL        |
| `canonical_url`       | TEXT         |       No | URL after normalization     |
| `source_published_at` | TIMESTAMPTZ  |      Yes | Source publication date     |
| `source_expires_at`   | TIMESTAMPTZ  |      Yes | Source expiry date          |
| `first_seen_at`       | TIMESTAMPTZ  |       No | First collection time       |
| `last_seen_at`        | TIMESTAMPTZ  |       No | Most recent collection time |
| `created_at`          | TIMESTAMPTZ  |       No | Creation time               |
| `updated_at`          | TIMESTAMPTZ  |       No | Last update                 |

### Constraints

```text
UNIQUE(source_id, external_job_id)
UNIQUE(source_id, canonical_url)
last_seen_at >= first_seen_at
```

### Nullable external ID

PostgreSQL allows multiple null values in a unique constraint.

If `external_job_id` is null, canonical URL is used.

### Original job link

The UI should choose the preferred source reference using this order:

1. direct company career page;
2. public ATS page;
3. other supported job source.

The exact priority belongs in application configuration, not the schema.

---

# 5.7 `job_analyses`

Stores the current structured requirement analysis for each canonical job.

### Columns

| Column                     | Type         | Nullable | Description                                  |
| -------------------------- | ------------ | -------: | -------------------------------------------- |
| `id`                       | UUID         |       No | Primary key                                  |
| `job_id`                   | UUID         |       No | FK to job                                    |
| `status`                   | ENUM         |       No | Current analysis status                      |
| `required_skills`          | TEXT[]       |       No | Canonical required skills                    |
| `preferred_skills`         | TEXT[]       |       No | Canonical preferred skills                   |
| `german_requirement`       | ENUM         |       No | Not mentioned, optional, preferred, required |
| `german_level`             | ENUM         |      Yes | Required CEFR level                          |
| `english_requirement`      | ENUM         |       No | English requirement                          |
| `minimum_years_experience` | NUMERIC(4,1) |      Yes | Minimum experience                           |
| `seniority`                | ENUM         |       No | Parsed seniority                             |
| `employment_type`          | ENUM         |       No | Analysis-derived type                        |
| `workplace_type`           | ENUM         |       No | Analysis-derived workplace                   |
| `education_requirements`   | JSONB        |       No | Small structured list                        |
| `evidence`                 | JSONB        |       No | Requirement evidence snippets                |
| `confidence`               | NUMERIC(4,3) |       No | 0 to 1                                       |
| `analysis_schema_version`  | VARCHAR(50)  |       No | Output schema version                        |
| `prompt_version`           | VARCHAR(50)  |      Yes | AI prompt version                            |
| `model_name`               | VARCHAR(150) |      Yes | AI model                                     |
| `processing_duration_ms`   | INTEGER      |      Yes | Processing duration                          |
| `error_code`               | VARCHAR(100) |      Yes | Failure code                                 |
| `error_message`            | TEXT         |      Yes | Sanitized failure description                |
| `analyzed_at`              | TIMESTAMPTZ  |      Yes | Successful/failed attempt time               |
| `created_at`               | TIMESTAMPTZ  |       No | Creation time                                |
| `updated_at`               | TIMESTAMPTZ  |       No | Last update                                  |

### Constraints

```text
UNIQUE(job_id)
confidence BETWEEN 0 AND 1
minimum_years_experience >= 0
processing_duration_ms >= 0
```

### Analysis status values

```text
PENDING
PROCESSING
COMPLETED
FAILED
NOT_REQUIRED
```

### Current analysis only

The initial schema stores one current analysis per job.

Do not add an analysis-history table until history is actually required.

---

# 5.8 `job_matches`

Stores the current deterministic match between one job and the active profile.

### Columns

| Column                     | Type        | Nullable | Description                            |
| -------------------------- | ----------- | -------: | -------------------------------------- |
| `id`                       | UUID        |       No | Primary key                            |
| `job_id`                   | UUID        |       No | FK to job                              |
| `profile_id`               | UUID        |       No | FK to active profile                   |
| `overall_score`            | SMALLINT    |       No | 0–100                                  |
| `recommendation`           | ENUM        |       No | Match category                         |
| `skill_score`              | SMALLINT    |       No | 0–100                                  |
| `language_score`           | SMALLINT    |       No | 0–100                                  |
| `experience_score`         | SMALLINT    |       No | 0–100                                  |
| `role_score`               | SMALLINT    |       No | 0–100                                  |
| `employment_type_score`    | SMALLINT    |       No | 0–100                                  |
| `location_score`           | SMALLINT    |       No | 0–100                                  |
| `work_authorization_score` | SMALLINT    |       No | 0–100                                  |
| `matched_skills`           | TEXT[]      |       No | Skills present in both profile and job |
| `missing_skills`           | TEXT[]      |       No | Required skills not in the profile     |
| `strengths`                | TEXT[]      |       No | Evidence-based match strengths         |
| `concerns`                 | TEXT[]      |       No | Evidence-based concerns                |
| `applied_penalties`        | JSONB       |       No | Versioned penalty details              |
| `scoring_version`          | VARCHAR(50) |       No | Matching rules version                 |
| `profile_version`          | INTEGER     |       No | Profile version used                   |
| `analysis_version`         | VARCHAR(50) |       No | Analysis schema/version used           |
| `is_stale`                 | BOOLEAN     |       No | Whether recalculation is needed        |
| `calculated_at`            | TIMESTAMPTZ |       No | Calculation time                       |
| `created_at`               | TIMESTAMPTZ |       No | Creation time                          |
| `updated_at`               | TIMESTAMPTZ |       No | Last update                            |

### Constraints

```text
UNIQUE(job_id, profile_id)

all score fields BETWEEN 0 AND 100
profile_version >= 1
```

### Recommendation values

```text
STRONG_MATCH
GOOD_MATCH
PARTIAL_MATCH
LOW_MATCH
NOT_ANALYZED
```

### Stale handling

Set `is_stale = true` when:

- profile version changes;
- job analysis changes;
- scoring version changes.

The dashboard may show the last score with a recalculation indicator, or omit stale scores according to the UX specification.

---

# 5.9 `collector_runs`

Stores manual and scheduled collector executions.

### Columns

| Column                | Type        | Nullable | Description                      |
| --------------------- | ----------- | -------: | -------------------------------- |
| `id`                  | UUID        |       No | Primary key                      |
| `source_id`           | UUID        |       No | FK to source                     |
| `trigger_type`        | ENUM        |       No | Manual, Scheduled, Retry         |
| `status`              | ENUM        |       No | Run status                       |
| `jobs_discovered`     | INTEGER     |       No | Raw jobs returned                |
| `jobs_created`        | INTEGER     |       No | Canonical jobs created           |
| `jobs_updated`        | INTEGER     |       No | Existing jobs updated            |
| `duplicates_detected` | INTEGER     |       No | Duplicate items detected         |
| `jobs_skipped`        | INTEGER     |       No | Invalid or intentionally skipped |
| `analysis_failures`   | INTEGER     |       No | Analysis failures                |
| `retry_count`         | INTEGER     |       No | Run-level retry count            |
| `started_at`          | TIMESTAMPTZ |      Yes | Start time                       |
| `finished_at`         | TIMESTAMPTZ |      Yes | Finish time                      |
| `heartbeat_at`        | TIMESTAMPTZ |      Yes | Worker heartbeat                 |
| `error_summary`       | TEXT        |      Yes | Sanitized summary                |
| `created_at`          | TIMESTAMPTZ |       No | Creation time                    |
| `updated_at`          | TIMESTAMPTZ |       No | Last update                      |

### Run statuses

```text
PENDING
RUNNING
COMPLETED
PARTIAL
FAILED
CANCELLED
```

### Trigger types

```text
MANUAL
SCHEDULED
RETRY
```

### Constraints

All counters and retry values must be non-negative.

### Active-run rule

Only one `PENDING` or `RUNNING` run should exist per source.

Because PostgreSQL partial indexes are not fully expressible in all Prisma workflows, implement this through:

- a database partial unique index using SQL migration; or
- a transaction with source-level locking.

Recommended:

```sql
CREATE UNIQUE INDEX ux_collector_runs_active_source
ON collector_runs(source_id)
WHERE status IN ('PENDING', 'RUNNING');
```

---

# 5.10 `collector_run_errors`

Stores job-level and run-level collector errors.

### Columns

| Column             | Type         | Nullable | Description                  |
| ------------------ | ------------ | -------: | ---------------------------- |
| `id`               | UUID         |       No | Primary key                  |
| `collector_run_id` | UUID         |       No | FK to collector run          |
| `stage`            | ENUM         |       No | Processing stage             |
| `error_code`       | VARCHAR(100) |       No | Stable machine-readable code |
| `message`          | TEXT         |       No | Sanitized error message      |
| `external_job_id`  | VARCHAR(255) |      Yes | Source job ID                |
| `source_url`       | TEXT         |      Yes | Related URL                  |
| `retryable`        | BOOLEAN      |       No | Whether retry may succeed    |
| `details`          | JSONB        |       No | Safe structured context      |
| `created_at`       | TIMESTAMPTZ  |       No | Error time                   |

> **Note:** `collector_run_errors` has no `updated_at` column by design. Error records are immutable — they are written once when the error occurs and never modified. Corrections are made by creating a new collector run.

### Error stages

```text
SOURCE_CONFIGURATION
COLLECTION
PARSING
NORMALIZATION
DEDUPLICATION
PERSISTENCE
ANALYSIS
MATCHING
UNKNOWN
```

### Data-safety rule

Do not store:

- credentials;
- complete secret request headers;
- API keys;
- raw cookies;
- full personal profile data.

---

## 6. Enum Definitions

# 6.1 `LanguageLevel`

```text
NONE
A1
A2
B1
B2
C1
C2
NATIVE
UNKNOWN
```

# 6.2 `LanguageRequirement`

```text
NOT_MENTIONED
OPTIONAL
PREFERRED
REQUIRED
```

# 6.3 `EmploymentType`

```text
FULL_TIME
PART_TIME
WORKING_STUDENT
INTERNSHIP
CONTRACT
TEMPORARY
UNKNOWN
```

# 6.4 `WorkplaceType`

```text
REMOTE
HYBRID
ONSITE
UNKNOWN
```

# 6.5 `SkillLevel`

```text
BEGINNER
INTERMEDIATE
ADVANCED
EXPERT
```

# 6.6 `WorkAuthorization`

Keep values generic and configurable.

Initial values:

```text
AUTHORIZED_GERMANY
STUDENT_RESIDENCE
REQUIRES_SPONSORSHIP
NOT_SPECIFIED
```

This field is only a matching category.

It is not legal advice.

# 6.7 `GermanFilterPreference`

```text
HIDE_INCOMPATIBLE
SHOW_WITH_WARNING
SHOW_ALL
```

# 6.8 `JobSourceType`

Create only implemented values.

Initial examples:

```text
GREENHOUSE
LEVER
PERSONIO
COMPANY_CAREER_PAGE
```

# 6.9 `AnalysisStatus`

Stored values in `job_analyses.status`:

```text
PENDING
PROCESSING
COMPLETED
FAILED
NOT_REQUIRED
```

**Display state — `NOT_ANALYZED`:**

`NOT_ANALYZED` is not stored in the database. It is a derived display state used by the API and UI when:

- no `job_analyses` row exists for a job; or
- `status = PENDING`; or
- `status = FAILED`.

The `job_matches.recommendation` enum also includes `NOT_ANALYZED` as a stored value for jobs that have never been successfully matched.

# 6.10 `Seniority`

```text
WORKING_STUDENT
INTERN
JUNIOR
MID
SENIOR
LEAD
MANAGER
UNKNOWN
```

# 6.11 `MatchRecommendation`

```text
STRONG_MATCH
GOOD_MATCH
PARTIAL_MATCH
LOW_MATCH
NOT_ANALYZED
```

# 6.12 `CollectorRunStatus`

```text
PENDING
RUNNING
COMPLETED
PARTIAL
FAILED
CANCELLED
```

# 6.13 `CollectorTriggerType`

```text
MANUAL
SCHEDULED
RETRY
```

# 6.14 `CollectorErrorStage`

```text
SOURCE_CONFIGURATION
COLLECTION
PARSING
NORMALIZATION
DEDUPLICATION
PERSISTENCE
ANALYSIS
MATCHING
UNKNOWN
```

---

## 7. Foreign-Key Behaviour

Use these deletion rules.

| Parent               | Child                   | On delete |
| -------------------- | ----------------------- | --------- |
| `candidate_profiles` | `profile_skills`        | CASCADE   |
| `candidate_profiles` | `job_matches`           | CASCADE   |
| `companies`          | `jobs`                  | RESTRICT  |
| `jobs`               | `job_source_references` | CASCADE   |
| `job_sources`        | `job_source_references` | RESTRICT  |
| `jobs`               | `job_analyses`          | CASCADE   |
| `jobs`               | `job_matches`           | CASCADE   |
| `job_sources`        | `collector_runs`        | RESTRICT  |
| `collector_runs`     | `collector_run_errors`  | CASCADE   |

### Why source deletion is restricted

A source should normally be disabled rather than deleted.

Historical source references and collector runs remain useful.

---

## 8. Required Indexes

# 8.1 Candidate profile and skills

```sql
CREATE UNIQUE INDEX ux_profile_skills_profile_name
ON profile_skills(profile_id, normalized_name);
```

# 8.2 Sources

```sql
CREATE UNIQUE INDEX ux_job_sources_name
ON job_sources(name);

CREATE INDEX ix_job_sources_enabled_schedule
ON job_sources(enabled, schedule);
```

# 8.3 Companies

```sql
CREATE UNIQUE INDEX ux_companies_normalized_name
ON companies(normalized_name);
```

# 8.4 Jobs

```sql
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
```

# 8.5 Source references

```sql
CREATE UNIQUE INDEX ux_source_reference_external
ON job_source_references(source_id, external_job_id)
WHERE external_job_id IS NOT NULL;

CREATE UNIQUE INDEX ux_source_reference_url
ON job_source_references(source_id, canonical_url);

CREATE INDEX ix_source_reference_job
ON job_source_references(job_id);
```

# 8.6 Analyses

```sql
CREATE UNIQUE INDEX ux_job_analyses_job
ON job_analyses(job_id);

CREATE INDEX ix_job_analyses_status
ON job_analyses(status);
```

# 8.7 Matches

```sql
CREATE UNIQUE INDEX ux_job_matches_job_profile
ON job_matches(job_id, profile_id);

CREATE INDEX ix_job_matches_dashboard
ON job_matches(is_stale, recommendation, overall_score DESC);

CREATE INDEX ix_job_matches_score
ON job_matches(overall_score DESC);
```

# 8.8 Collector runs

```sql
CREATE INDEX ix_collector_runs_source_created
ON collector_runs(source_id, created_at DESC);

CREATE INDEX ix_collector_runs_status
ON collector_runs(status, created_at);

CREATE UNIQUE INDEX ux_collector_runs_active_source
ON collector_runs(source_id)
WHERE status IN ('PENDING', 'RUNNING');
```

# 8.9 Collector errors

```sql
CREATE INDEX ix_collector_run_errors_run
ON collector_run_errors(collector_run_id, created_at);
```

---

## 9. Search Strategy

Use PostgreSQL first.

Initial search may use:

- `ILIKE` for title, company, and location;
- indexed filters for status, source, employment type, and score;
- array overlap for matched skills;
- PostgreSQL full-text search later if needed.

Do not add Elasticsearch for the initial scope.

If text search becomes slow, introduce a generated `tsvector` column through a separate approved decision.

---

## 10. Write Workflows

# 10.1 Create or update profile

```text
validate profile
→ upsert candidate_profiles
→ replace or update profile_skills
→ increment profile_version
→ mark job_matches as stale
```

Use one transaction.

# 10.2 Create manual collection run

```text
validate source
→ verify enabled
→ verify no active run
→ insert collector_runs with PENDING
→ return run ID
```

The API stops here.

# 10.3 Worker claims run

Recommended transaction:

```text
select one PENDING run using FOR UPDATE SKIP LOCKED
→ update status to RUNNING
→ set started_at and heartbeat_at
→ commit
```

This prevents two worker loops from claiming the same run.

# 10.4 Upsert collected job

```text
normalize raw job
→ find existing source reference
→ otherwise find canonical duplicate candidate
→ create/update company
→ create/update canonical job
→ create/update source reference
→ compare content hash
→ mark analysis pending only if needed
```

Use a transaction for canonical job and source reference changes.

# 10.5 Store analysis

```text
upsert job_analysis
→ store status and version metadata
→ mark existing job_match stale
```

# 10.6 Store match

```text
load active profile
→ load completed analysis
→ calculate deterministic match
→ upsert job_match
→ set is_stale false
```

---

## 11. Read Workflows

# 11.1 Dashboard list

The main dashboard query joins:

```text
jobs
companies
job_matches
job_analyses
preferred job_source_reference
```

Default conditions:

```text
jobs.is_active = true
jobs.hidden_at IS NULL
job_matches.is_stale = false
```

Ordering:

```text
overall_score DESC
published_at DESC
last_collected_at DESC
```

# 11.2 Saved jobs

```text
jobs.saved_at IS NOT NULL
```

# 11.3 Hidden jobs

```text
jobs.hidden_at IS NOT NULL
```

# 11.4 Not analyzed

```text
job_analyses missing
OR status != COMPLETED
OR job_match missing
```

---

## 12. Data Lifecycle

### Active jobs

Active jobs appear in default results.

### Inactive jobs

Inactive jobs remain stored for:

- history;
- duplicate detection;
- possible reactivation.

### Source references

Source references update `last_seen_at` whenever recollected.

### Collector runs

Keep run and error history for operational debugging.

A later cleanup job may remove very old successful run details, but no retention policy is required in the initial release.

### Saved and hidden state

Saved and hidden state remains until manually changed, even if the job becomes inactive.

---

## 13. Data Migration Rules

Every database change must include:

- Prisma schema update;
- generated SQL migration;
- review of indexes and constraints;
- compatibility impact;
- tests where relevant.

Do not:

- use `prisma db push` as the production migration process;
- silently drop columns;
- delete production data without explicit approval;
- make enum changes without a migration plan.

Use nullable columns or staged migrations when introducing required fields to existing tables.

---

## 14. Seed Data

The initial development seed may create:

- one example candidate profile;
- a small skill set;
- one disabled example source;
- sample jobs only in development/test environments.

Do not seed:

- real API keys;
- personal secret information;
- production credentials.

---

## 15. Prisma Modeling Guidance

Prisma is the ORM, but database design remains authoritative.

Use:

- Prisma enums for stable enum values;
- `Decimal` for salary and experience decimals;
- `Json` for small flexible structures;
- raw SQL migrations for partial indexes when Prisma cannot express them.

Do not use JSONB to avoid designing relational fields that are frequently queried.

Good JSONB use:

- collector non-secret configuration;
- requirement evidence;
- penalty details;
- safe error details.

Poor JSONB use:

- whole job records;
- profile skills;
- match component scores;
- source references.

---

## 16. Simplifications Intentionally Chosen

To avoid overengineering, the initial schema does not include:

- `users`;
- `roles`;
- `permissions`;
- `notifications`;
- `applications`;
- `application_status_history`;
- `saved_jobs`;
- `hidden_jobs`;
- `ai_runs`;
- `job_analysis_history`;
- `job_match_history`;
- event-store tables;
- generic audit-log tables.

Add a new table only when a real requirement needs independent history, cardinality, or querying.

---

## 17. Data Integrity Checklist

The implementation is complete when:

- only one candidate profile can be used;
- duplicate profile skills are prevented;
- source/external ID uniqueness is enforced;
- source/canonical URL uniqueness is enforced;
- one current analysis exists per job;
- one current match exists per job/profile;
- score ranges are validated;
- active collection-run overlap is prevented;
- foreign-key deletion behaviour matches this document;
- required dashboard indexes exist;
- saved and hidden states work through timestamps;
- all schema changes use migrations.

---

## 18. Final ERD Summary

```text
Candidate Profile
    └── Profile Skills

Job Source
    ├── Collector Runs
    │   └── Collector Run Errors
    └── Job Source References
            └── Canonical Job
                    ├── Company
                    ├── Job Analysis
                    ├── Job Match
                    ├── Saved timestamp
                    └── Hidden timestamp
```

This model is the approved initial database baseline.

Do not add new entities unless an approved requirement cannot be implemented cleanly with this schema.
