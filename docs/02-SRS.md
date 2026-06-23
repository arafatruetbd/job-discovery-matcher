# Software Requirements Specification

**Project:** Job Discovery Matcher  
**Document:** `02-SRS.md`  
**Version:** 1.1  
**Status:** Approved requirements baseline  
**Audience:** AI coding agents, developers, and reviewers  
**System type:** Single-user personal web application

---

## 1. Purpose

This document defines the required behaviour of Job Discovery Matcher.

The system shall:

1. maintain one candidate profile;
2. collect jobs from configured sources;
3. normalize and deduplicate jobs;
4. extract job requirements;
5. match jobs against the candidate profile;
6. display ranked results;
7. allow saved and hidden job states;
8. expose basic collection status and errors.

Technical implementation details belong in `03-ARCHITECTURE-DESIGN.md`.

---

## 2. Scope

### In scope

- single candidate profile;
- source configuration;
- manual and scheduled collection;
- normalization;
- deduplication;
- requirement extraction;
- deterministic matching;
- dashboard;
- job details;
- search, filters, sorting, and pagination;
- save and hide actions;
- collection-run history;
- recoverable retries.

### Out of scope

- multi-user support;
- public registration;
- roles;
- admin dashboard;
- notifications;
- application tracking;
- resume tailoring;
- cover letters;
- extension integration;
- auto-apply;
- billing;
- mobile applications;
- microservices.

---

## 3. Definitions

| Term              | Definition                                   |
| ----------------- | -------------------------------------------- |
| Candidate Profile | The single active profile used for matching  |
| Job Source        | Configured external source                   |
| Collector         | Source-specific job retrieval component      |
| Raw Job           | Source data before normalization             |
| Normalized Job    | Job data converted into the common model     |
| Job Analysis      | Structured requirements extracted from a job |
| Job Match         | Deterministic comparison result              |
| Canonical URL     | Normalized primary job URL                   |
| Saved             | Bookmarked for later review                  |
| Hidden            | Excluded from default result views           |
| Collection Run    | One collector execution                      |

---

## 4. Actors

### ACT-001 — User

The single user can:

- manage the candidate profile;
- manage sources;
- start collection;
- review collection status;
- browse jobs;
- save and hide jobs;
- open original advertisements.

### ACT-002 — Worker

The worker:

- claims pending collection runs;
- executes collectors;
- normalizes jobs;
- detects duplicates;
- analyzes requirements;
- calculates matches;
- records results and errors.

---

# 5. Functional Requirements

## 5.1 Candidate Profile

### FR-PROFILE-001 — Store one active profile

The system shall maintain one active candidate profile.

### FR-PROFILE-002 — Profile fields

The profile shall support:

- display name;
- current location;
- target roles;
- preferred employment types;
- preferred locations;
- preferred workplace types;
- skills;
- skill level;
- years of skill experience;
- total professional experience;
- German level;
- English level;
- work-authorization category;
- minimum match score;
- German filtering preference;
- profile version.

### FR-PROFILE-003 — Update profile

The user shall be able to update the profile.

### FR-PROFILE-004 — Reset profile

The user shall be able to reset profile data.

After reset:

- matching shall be disabled;
- existing jobs shall remain stored;
- a new valid profile must be created before match recalculation.

### FR-PROFILE-005 — Validation

The system shall validate:

- at least one target role;
- supported language levels;
- non-negative experience values;
- minimum score between 0 and 100;
- non-empty, normalized, unique skill names.

### FR-PROFILE-006 — Versioning

Matching-relevant changes shall increment the profile version.

The following profile fields are matching-relevant and shall trigger a profile-version increment when changed:

- `targetRoles`;
- `preferredEmploymentTypes`;
- `preferredLocations`;
- `preferredWorkplaceTypes`;
- `totalYearsExperience`;
- `germanLevel`;
- `englishLevel`;
- `workAuthorization`;
- `minimumMatchScore`;
- `germanFilterPreference`;
- `skills` (any skill added, removed, or changed in level, experience, or priority).

The following fields are informational and shall not trigger a version increment:

- `displayName`;
- `currentLocation` (stored for display only; matching uses `preferredLocations`).

### FR-PROFILE-007 — Recalculation

After matching-relevant profile changes:

- existing matches shall become stale;
- recalculation shall happen asynchronously;
- the profile update request shall not wait for all jobs.

---

## 5.2 Job Sources

### FR-SOURCE-001 — Configure source

The user shall be able to create and update a supported source.

### FR-SOURCE-002 — Source fields

A source shall contain:

- name;
- type;
- base URL or endpoint;
- enabled state;
- optional schedule;
- source-specific non-secret configuration.

### FR-SOURCE-003 — Secret handling

Secret credentials shall be loaded from environment configuration or another approved secret mechanism.

### FR-SOURCE-004 — Enable and disable

Disabled sources shall not run automatically.

### FR-SOURCE-005 — Validate configuration

Source configuration shall be validated before collection.

### FR-SOURCE-006 — Manual run

The user shall be able to start a manual run for an enabled source.

### FR-SOURCE-007 — Approved collection

Collectors may use public APIs, feeds, permitted HTML pages, and approved company career pages.

They shall not bypass access controls, CAPTCHAs, or login requirements.

---

## 5.3 Collection Runs

### FR-RUN-001 — Run record

Every manual or scheduled execution shall create one collection-run record.

### FR-RUN-002 — Run statuses

```text
PENDING
RUNNING
COMPLETED
PARTIAL
FAILED
CANCELLED
```

### FR-RUN-003 — Run statistics

Runs shall record, where applicable:

- jobs discovered;
- jobs created;
- jobs updated;
- duplicates;
- jobs skipped;
- analysis failures;
- duration;
- error summary.

### FR-RUN-004 — Worker coordination

The API shall create a `PENDING` run.

The worker shall claim pending runs from the database.

The API shall not perform scraping directly or call the worker process directly.

### FR-RUN-005 — Prevent duplicate active runs

The system shall prevent overlapping active runs for the same source unless explicitly configured.

### FR-RUN-006 — Source isolation

Failure of one source shall not stop another source.

### FR-RUN-007 — Job isolation

Failure of one job shall not fail the entire source run.

### FR-RUN-008 — Abandoned runs

The worker shall detect abandoned `RUNNING` records after unexpected shutdown and mark or retry them according to the approved recovery rule.

---

## 5.4 Scheduling

### FR-SCHEDULE-001

The system shall support scheduled collection.

### FR-SCHEDULE-002

Each source may have its own schedule.

### FR-SCHEDULE-003

A source without a schedule shall run manually only.

### FR-SCHEDULE-004

Collection concurrency shall be configurable and bounded.

---

## 5.5 Raw Collection

### FR-COLLECT-001

Every collector shall return a common raw-job contract.

### FR-COLLECT-002 — Required fields

A raw job shall contain:

- source ID;
- title;
- company name;
- original or canonical URL;
- collection timestamp.

### FR-COLLECT-003 — Optional fields

A raw job may contain:

- external job ID;
- location;
- HTML or text description;
- employment type;
- workplace type;
- salary text;
- publication date;
- expiry date;
- raw provider payload.

### FR-COLLECT-004

Missing optional fields shall not automatically reject the job.

### FR-COLLECT-005

Each collector request shall use a configurable timeout.

### FR-COLLECT-006

Recoverable failures shall use bounded retries with delay or backoff.

### FR-COLLECT-007

Collectors shall respect configured and source-defined rate limits.

---

## 5.6 Normalization

### FR-NORM-001

Raw jobs shall be converted into one normalized model.

### FR-NORM-002 — Fields

The normalized model shall support:

- source ID;
- external job ID;
- canonical URL;
- title and normalized title;
- company and normalized company;
- location and normalized location;
- description text;
- employment type;
- workplace type;
- salary range and currency;
- publication date;
- expiry date;
- first and last collected timestamps;
- active status;
- content hash.

### FR-NORM-003

Scraped HTML shall be sanitized before display or plain-text conversion.

### FR-NORM-004 — Employment types

```text
FULL_TIME
PART_TIME
WORKING_STUDENT
INTERNSHIP
CONTRACT
TEMPORARY
UNKNOWN
```

### FR-NORM-005 — Workplace types

```text
REMOTE
HYBRID
ONSITE
UNKNOWN
```

### FR-NORM-006

Enough source data shall be preserved for debugging without exposing unsafe content to the frontend.

---

## 5.7 Deduplication

### FR-DUP-001 — Order

1. same source and external job ID;
2. same canonical URL;
3. same normalized company, title, and location;
4. approved description similarity when necessary.

### FR-DUP-002

Repeated unchanged collection shall not create duplicate jobs.

### FR-DUP-003

Existing jobs shall update freshness, changed fields, and active status.

### FR-DUP-004

Requirement analysis shall rerun only when:

- no analysis exists;
- content changed materially;
- previous analysis failed;
- schema, prompt, or analysis version requires it.

### FR-DUP-005

When the same role appears on several sources, the system should preserve source references while presenting one canonical job where practical.

---

## 5.8 Requirement Analysis

### FR-ANALYSIS-001

The system shall extract structured requirements.

### FR-ANALYSIS-002 — Fields

- required skills;
- preferred skills;
- German requirement and level;
- English requirement;
- minimum years of experience;
- seniority;
- employment type;
- workplace type;
- education requirements;
- evidence;
- confidence;
- status.

### FR-ANALYSIS-003 — Language requirement

```text
NOT_MENTIONED
OPTIONAL
PREFERRED
REQUIRED
```

### FR-ANALYSIS-004 — Language levels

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

### FR-ANALYSIS-005

Deterministic extraction shall run before AI.

### FR-ANALYSIS-006

AI may process unresolved or ambiguous fields.

### FR-ANALYSIS-007

AI output shall be validated against a runtime schema.

### FR-ANALYSIS-008

Invalid output shall be retried or marked failed.

### FR-ANALYSIS-009 — Metadata

Record:

- model;
- prompt version;
- schema version;
- processing duration;
- confidence;
- status;
- error code.

### FR-ANALYSIS-010

When analysis fails, the normalized job shall remain stored and visible as `NOT_ANALYZED` or `ANALYSIS_FAILED`.

---

## 5.9 Match Scoring

### FR-MATCH-001

Every analyzed active job shall be compared with the active profile.

### FR-MATCH-002 — Components

- skills;
- language;
- experience;
- target role;
- employment type;
- location and workplace;
- work authorization where relevant.

### FR-MATCH-003

All component and overall scores shall be between 0 and 100.

### FR-MATCH-004

The final score shall be deterministic and versioned.

AI shall not directly assign it.

### FR-MATCH-005

Weights, penalties, hard filters, and thresholds shall be centralized in one versioned configuration.

The configuration file location is:

```text
packages/shared/src/matching/scoring-config.ts
```

### FR-MATCH-005a — Initial scoring thresholds

The initial recommendation thresholds are:

| Recommendation  | Minimum overall score |
| --------------- | --------------------: |
| `STRONG_MATCH`  |                    85 |
| `GOOD_MATCH`    |                    70 |
| `PARTIAL_MATCH` |                    50 |
| `LOW_MATCH`     |                  < 50 |

A critical incompatibility (e.g. German C1 required vs. profile A1) may cap the recommendation below the score threshold.

The initial component weights are:

| Component            | Weight |
| -------------------- | -----: |
| Skills               |    35% |
| Language             |    25% |
| Role                 |    15% |
| Employment type      |    10% |
| Experience           |    10% |
| Location / workplace |     5% |

Work authorization is an optional adjustment applied when the job explicitly specifies a sponsorship requirement.

These values are the approved initial defaults. All thresholds and weights must be stored as named constants with the scoring version in `scoring-config.ts` and must not be distributed across modules.

### FR-MATCH-006 — Output

- overall score;
- recommendation;
- component scores;
- matched skills;
- missing skills;
- strengths;
- concerns;
- penalties;
- scoring version;
- profile version;
- analysis version.

### FR-MATCH-007 — Recommendations

```text
STRONG_MATCH
GOOD_MATCH
PARTIAL_MATCH
LOW_MATCH
NOT_ANALYZED
```

### FR-MATCH-008

A critical incompatibility may cap the recommendation.

### FR-MATCH-009

When German is explicitly required above the candidate's level, the system shall:

- reduce the language score;
- show a clear concern;
- apply the configured filter or cap.

### FR-MATCH-010

Explanations shall reference actual profile and job evidence.

### FR-MATCH-011

Matches shall recalculate when profile, analysis, or scoring versions change, or when a previous match failed.

---

## 5.10 Dashboard and Jobs

### FR-DASH-001

The dashboard shall display active jobs and match results.

### FR-DASH-002 — Job card

- title;
- company;
- location;
- source;
- publication date;
- employment type;
- workplace type;
- match score;
- recommendation;
- German requirement;
- matched skills;
- main concern;
- saved state;
- original URL.

### FR-DASH-003

Jobs without valid analysis shall be marked clearly.

### FR-DASH-004

The dashboard shall show:

- active jobs;
- newly collected jobs;
- strong matches;
- saved jobs;
- latest collection status.

### FR-DASH-005 — Default order

1. non-hidden jobs;
2. jobs meeting minimum score;
3. highest match score;
4. newest publication date;
5. newest collection date.

---

## 5.11 Search, Filters, and Sorting

### FR-QUERY-001

Text search shall cover title, company, skill keyword, and location.

### FR-QUERY-002 — Filters

- recommendation;
- score range;
- source;
- employment type;
- workplace type;
- German requirement;
- location;
- publication date;
- saved state;
- hidden state;
- analysis status.

### FR-QUERY-003 — Sorting

- best match;
- newest publication;
- newest collection;
- language compatibility;
- company;
- title.

### FR-QUERY-004

Job lists shall support pagination.

### FR-QUERY-005

The web application should keep search, filters, sorting, and page in the URL where practical.

### FR-QUERY-006

Saved, Hidden, Strong Matches, and Not Analyzed shall be filters or tabs within the Jobs screen, not separate application modules.

---

## 5.12 Job Details

### FR-DETAIL-001

The user shall be able to open a job-detail page.

### FR-DETAIL-002 — Content

- normalized fields;
- sanitized description;
- analysis;
- component scores;
- matched and missing skills;
- strengths and concerns;
- evidence;
- source information;
- original URL.

### FR-DETAIL-003

The original-job action shall open the source advertisement.

### FR-DETAIL-004

Unsanitized scraped HTML shall never be rendered.

---

## 5.13 Saved and Hidden State

### FR-STATE-001

The user shall be able to save and unsave a job.

### FR-STATE-002

The user shall be able to hide and unhide a job.

### FR-STATE-003

Hidden jobs shall be excluded from default results.

### FR-STATE-004

Saved means bookmarked only.

It shall not create application-tracking data.

### FR-STATE-005

For the single-user system, saved and hidden state may be stored directly on the job record or in an equivalent simplified model approved by the ERD.

---

## 5.14 Activity and Expiry

### FR-ACTIVE-001

Jobs shall have active/inactive state.

### FR-ACTIVE-002

A job may become inactive when:

- expiry date has passed;
- the source confirms removal;
- approved reconciliation rules consider it absent.

### FR-ACTIVE-003

Inactive jobs may remain stored for history and duplicate prevention.

### FR-ACTIVE-004

Inactive jobs shall be excluded from default views.

---

## 5.15 Health and Collection Status

### FR-OPS-001

The API shall expose a basic health endpoint.

### FR-OPS-002

Health shall include API and database connectivity.

### FR-OPS-003

The user shall be able to view recent collection runs and basic errors.

### FR-OPS-004

Recoverable failed runs may be retried.

### FR-OPS-005

This functionality is personal operational status, not an admin module.

---

# 6. Business Rules

- **BR-001:** One active profile is used for matching.
- **BR-002:** One source failure shall not block another.
- **BR-003:** Repeated unchanged collection shall not create duplicates.
- **BR-004:** Same profile, analysis, and scoring versions shall produce the same score.
- **BR-005:** German shall be considered mandatory only with sufficient evidence.
- **BR-006:** Missing or ambiguous values shall be `UNKNOWN`, not guessed.
- **BR-007:** Low-confidence AI extraction shall be identifiable.
- **BR-008:** Recommendations are advisory.
- **BR-009:** Saved means bookmarked only.
- **BR-010:** Recent jobs should rank above older jobs when other factors are equal.

---

# 7. Validation Rules

## Profile

| Field              | Rule                                     |
| ------------------ | ---------------------------------------- |
| Target roles       | At least one                             |
| Total experience   | Minimum 0                                |
| Skill experience   | Minimum 0                                |
| German level       | Supported `LanguageLevel` enum           |
| English level      | Supported `LanguageLevel` enum           |
| Work authorization | Supported `WorkAuthorization` enum       |
| Minimum score      | 0–100                                    |
| Search radius      | Positive when provided                   |
| Skill name         | Non-empty and unique after normalization |

### Work authorization values

The `workAuthorization` field accepts only these values:

| Value                  | Description                                               |
| ---------------------- | --------------------------------------------------------- |
| `AUTHORIZED_GERMANY`   | Full German/EU work authorization without restrictions    |
| `STUDENT_RESIDENCE`    | Student residence permit; working-hour restrictions apply |
| `REQUIRES_SPONSORSHIP` | Requires employer-sponsored work permit                   |
| `NOT_SPECIFIED`        | Authorization status not specified                        |

This field is a matching category only. It is not legal advice and does not store legal documents.

## Source

| Field         | Rule                               |
| ------------- | ---------------------------------- |
| Name          | Required                           |
| Type          | Supported collector type           |
| Base URL      | Valid HTTP/HTTPS URL when required |
| Schedule      | Valid supported cron expression    |
| Configuration | Matches collector-specific schema  |

## Job

A valid job requires:

- title;
- company;
- source;
- original or canonical URL.

---

# 8. Errors

Use:

```json
{
  "errorCode": "JOB_NOT_FOUND",
  "message": "Job not found",
  "requestId": "req_123",
  "timestamp": "2026-06-19T10:00:00Z"
}
```

Do not expose stack traces, SQL, credentials, API keys, or secrets.

Collector error codes should include:

```text
INVALID_CONFIGURATION
SOURCE_UNAVAILABLE
ACCESS_DENIED
RATE_LIMITED
TIMEOUT
PARSE_FAILED
UNEXPECTED_RESPONSE
UNKNOWN_ERROR
```

Use `PARTIAL` when some jobs succeed and others fail.

---

# 9. Non-Functional Requirements

## Performance

- paginated job-list responses should normally complete within 1 second;
- collection and AI processing shall not block dashboard requests;
- normal views shall not load all jobs into memory.

## Capacity

Initial target:

- up to 100,000 stored jobs;
- up to 20 configured sources;
- several thousand analyzed active jobs.

No separate search engine is required initially.

## Reliability

- source and job failures are isolated;
- recoverable failures use bounded retries;
- normalized jobs remain stored when analysis fails;
- collection and upsert are idempotent;
- database backup and restore are documented.

## Security

- secrets use environment configuration;
- external input is validated;
- scraped HTML is sanitized;
- internet deployment uses HTTPS;
- CORS is restricted;
- public registration is not implemented;
- internet-accessible deployment uses simple single-user protection.

## Privacy

- store only profile data needed for matching;
- do not require passport, residence-permit, health, or exact-address data;
- profile can be updated or reset.

## Maintainability

- strict TypeScript;
- source-specific parsing isolated in collectors;
- scoring centralized and versioned;
- database changes use migrations;
- public API changes update contracts and tests.

## Testability

- collectors use stored fixtures;
- automated tests do not depend on live sites;
- AI providers are mocked;
- scoring and deduplication have unit tests;
- critical workflow has E2E coverage.

## Deployment

Baseline services:

```text
web
api
worker
postgres
```

Redis is not required initially.

---

# 10. Data Requirements

The ERD may simplify storage for the single-user scope.

Expected models:

```text
candidate_profile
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

Saved and hidden state may be stored directly on `jobs`.

AI metadata may be stored on `job_analyses`.

Separate `saved_jobs`, `hidden_jobs`, or `ai_runs` tables are optional only when history or multiple attempts are required.

---

# 11. Required Interfaces

## Web routes

```text
/dashboard
/jobs
/jobs/:id
/profile
/sources
/collection-runs
```

There is no separate Settings route unless specific future requirements define it.

## API groups

```text
/profile
/job-sources
/jobs
/collector-runs
/dashboard
/health
```

The detailed contract belongs in `05-API-CONTRACT.md`.

---

# 12. Main Acceptance Scenarios

### AC-001 — First-source workflow

Given a valid profile and enabled source, when the source runs, jobs shall be collected, normalized, deduplicated, analyzed, matched, and displayed.

### AC-002 — Duplicate prevention

Collecting the same unchanged job twice shall update the existing record rather than create another.

### AC-003 — German incompatibility

A job requiring German C1 against a profile with A1 shall receive a low language score, a clear concern, and the configured cap or filter.

### AC-004 — English-friendly job

English required with German optional or not mentioned shall not receive a German penalty.

### AC-005 — Source failure isolation

If one source fails, another shall continue and the failed run shall record an error.

### AC-006 — Analysis failure

A normalized job shall remain stored and be eligible for retry when analysis fails.

### AC-007 — Saved state

Saving a job shall make it visible through the Saved filter without creating application-tracking data.

### AC-008 — Hidden state

Hiding a job shall remove it from default results and keep it available through the Hidden filter.

### AC-009 — Profile change

A profile change shall mark existing matches stale and trigger asynchronous recalculation.

### AC-010 — Original source

The original-job action shall open the source URL.

---

# 13. Priorities

## Must have

- profile;
- source configuration;
- manual collection;
- one collector;
- normalization;
- deduplication;
- persistence;
- requirement extraction;
- deterministic scoring;
- dashboard;
- details;
- filters and sorting;
- saved and hidden states;
- collection status;
- Docker Compose.

## Should have

- scheduling;
- automatic recalculation;
- AI-assisted extraction;
- multiple sources;
- expiry handling;
- dashboard summary.

## Could have later

- advanced similarity deduplication;
- source reconciliation;
- richer salary parsing;
- additional AI providers;
- improved ranking.

## Will not have now

- notifications;
- admin;
- multi-user support;
- application tracking;
- extension integration;
- auto-apply.

---

# 14. Completion Criteria

The initial product is complete when:

1. one profile can be configured;
2. one stable source works end-to-end;
3. manual collection succeeds;
4. repeated collection is idempotent;
5. jobs are normalized and persisted;
6. requirements are extracted;
7. deterministic matches are stored;
8. the dashboard ranks jobs;
9. search, filters, and sorting work;
10. jobs can be saved and hidden;
11. collection failures are visible and isolated;
12. the application runs with Docker Compose;
13. required tests pass;
14. documentation is current.
