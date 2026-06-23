# Implementation Roadmap

**Project:** Job Discovery Matcher  
**Document:** `08-IMPLEMENTATION-ROADMAP.md`  
**Version:** 1.0  
**Status:** Approved implementation sequence  
**Audience:** AI coding agents, developers, and reviewers  
**Delivery strategy:** One complete vertical slice before additional sources

---

## 1. Purpose

This document defines the order in which Job Discovery Matcher shall be implemented.

The roadmap is designed to:

- reduce implementation risk;
- avoid building unused infrastructure;
- keep dependencies clear;
- deliver a working end-to-end flow early;
- prevent the coding agent from implementing several incomplete modules in parallel.

The approved end-to-end workflow is:

```text
candidate profile
→ one job source
→ collection run
→ normalization
→ deduplication
→ requirement analysis
→ deterministic matching
→ ranked dashboard
→ save and hide
```

Additional sources shall be added only after this workflow is stable.

---

## 2. Roadmap Rules

### 2.1 Build vertically

Prefer a complete usable feature across:

```text
database
→ backend
→ worker
→ frontend
→ tests
→ documentation
```

Do not complete all database work, then all backend work, then all frontend work without validating the full workflow.

### 2.2 One phase at a time

A phase must meet its exit criteria before the next dependent phase begins.

Small preparation work for the next phase is allowed only when it does not expand scope.

### 2.3 One source first

Implement one stable source end-to-end before adding a second collector.

Recommended first-source qualities:

- public structured API;
- stable response format;
- no login;
- no CAPTCHA;
- clear external job ID;
- testable with saved fixtures.

### 2.4 Keep the initial architecture

The initial runtime remains:

```text
web
api
worker
postgres
```

Do not add Redis, microservices, Elasticsearch, notifications, application tracking, or multi-user support.

### 2.5 Tests are part of each phase

Do not postpone all testing until the end.

Each phase must include the tests required by:

```text
02-SRS.md
07-ACCEPTANCE-CRITERIA.md
09-TEST-STRATEGY.md
```

---

## 3. Phase Overview

| Phase | Name                             | Main outcome                                  |
| ----: | -------------------------------- | --------------------------------------------- |
|     0 | Project Foundation               | All services start locally                    |
|     1 | Database Foundation              | Approved schema and migrations exist          |
|     2 | Candidate Profile                | One profile can be created and updated        |
|     3 | Job Sources and Run Coordination | Sources and pending runs work                 |
|     4 | First Collector                  | One source returns validated raw jobs         |
|     5 | Job Processing                   | Jobs are normalized, deduplicated, and stored |
|     6 | Requirement Analysis             | Structured analysis is persisted              |
|     7 | Deterministic Matching           | Jobs receive explainable scores               |
|     8 | Dashboard and Job Review         | User can browse, filter, save, and hide       |
|     9 | Scheduling and Reliability       | Automated collection and recovery work        |
|    10 | Additional Sources               | New collectors reuse the stable pipeline      |
|    11 | Production Hardening             | Deployable personal production release        |

---

# 4. Phase 0 — Project Foundation

## Objective

Create the repository and local runtime without implementing business features.

## Deliverables

### Repository

Create the approved workspace:

```text
apps/web
apps/api
apps/worker
packages/database
packages/shared
packages/config
docs
fixtures
```

### Tooling

Configure:

- package manager workspace;
- TypeScript strict mode;
- formatter;
- linting;
- test runner;
- environment validation;
- shared scripts.

### Applications

Create minimal:

- Next.js web application;
- NestJS API;
- NestJS worker.

### Infrastructure

Create Docker Compose services:

```text
web
api
worker
postgres
```

### Health

Implement:

```http
GET /api/v1/health
```

The endpoint must verify API process and database connectivity.

### Documentation

Create or update:

- root `README.md`;
- `.env.example`;
- local startup instructions;
- migration commands;
- test commands.

## Tests

- API health unit or integration test;
- environment-validation tests;
- workspace build verification.

## Exit criteria

- all four services start with Docker Compose;
- API health becomes healthy;
- formatter, lint, type check, and build pass;
- no business feature has been added prematurely.

---

# 5. Phase 1 — Database Foundation

## Objective

Implement the approved database schema from `04-DATABASE-ERD.md`.

## Deliverables

Create Prisma models and migrations for:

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

Add:

- enums;
- foreign keys;
- unique constraints;
- score checks where supported;
- required indexes;
- partial unique index for active collection runs through SQL migration.

Create:

- database client package;
- migration scripts;
- development seed script;
- test database setup.

## Important constraints

- no `users` table;
- no notification tables;
- no application-tracking tables;
- saved and hidden state remain on `jobs`;
- one current analysis per job;
- one current match per job/profile.

## Tests

- migration applies to an empty database;
- unique profile skill constraint;
- unique source reference constraints;
- active-run overlap prevention;
- cascade and restrict behaviour;
- database reset for test environment.

## Exit criteria

- schema matches the ERD;
- migrations run successfully;
- required indexes exist;
- no out-of-scope tables exist;
- tests pass.

---

# 6. Phase 2 — Candidate Profile

## Objective

Allow the user to configure the single profile used for matching.

## Deliverables

### API

Implement:

```http
GET    /api/v1/profile
PUT    /api/v1/profile
DELETE /api/v1/profile
```

Support:

- profile upsert;
- validation;
- normalized unique skills;
- profile version increment;
- reset behaviour;
- stale-match marking.

### Frontend

Implement `/profile` with:

- basic information;
- target roles;
- employment preferences;
- workplace preferences;
- locations;
- language levels;
- German filtering preference;
- work-authorization category;
- skill editor;
- minimum match score;
- reset confirmation.

### Worker preparation

Add a safe method for detecting stale matches.

Do not implement complete scoring yet.

## Tests

- create first profile;
- update existing profile;
- reject invalid values;
- prevent duplicate normalized skills;
- increment profile version;
- reset profile without deleting jobs;
- profile form validation;
- reset confirmation behaviour.

## Exit criteria

- profile can be created, loaded, updated, and reset;
- API matches `05-API-CONTRACT.md`;
- acceptance criteria `AC-PROFILE-*` pass;
- no multi-user logic exists.

---

# 7. Phase 3 — Job Sources and Run Coordination

## Objective

Configure sources and establish database-backed API-to-worker coordination.

## Deliverables

### API

Implement:

```http
GET   /api/v1/job-sources
POST  /api/v1/job-sources
PATCH /api/v1/job-sources/:sourceId
POST  /api/v1/job-sources/:sourceId/run
```

Implement:

```http
GET  /api/v1/collector-runs
GET  /api/v1/collector-runs/:runId
POST /api/v1/collector-runs/:runId/retry
```

### Worker

Implement:

- polling for `PENDING` runs;
- atomic run claim;
- transition to `RUNNING`;
- heartbeat updates;
- final status updates;
- abandoned-run detection foundation.

### Frontend

Implement:

- `/sources`;
- source list;
- add/edit source form;
- enable/disable;
- Run Now action;
- `/collection-runs`;
- run list and detail view.

At this phase, a claimed run may use a temporary placeholder processor before the first collector is complete.

## Tests

- source creation and validation;
- duplicate source name;
- disabled-source run rejection;
- pending run creation;
- active-run conflict;
- one worker claims a run once;
- retry eligibility;
- source and run UI states.

## Exit criteria

- API creates pending runs only;
- worker claims runs through PostgreSQL;
- no direct API-to-worker call exists;
- run status is visible in the UI;
- acceptance criteria `AC-SOURCE-*` and core `AC-RUN-*` pass.

---

# 8. Phase 4 — First Collector

## Objective

Implement one production-quality collector using the shared contract.

## Source selection

Choose one approved structured source.

Preferred order:

```text
Greenhouse
Lever
Personio
another approved structured source
```

Choose based on the actual target companies and source accessibility.

## Deliverables

### Shared contracts

Implement:

```text
JobCollector
JobSourceConfig
CollectorContext
RawJob
CollectorValidationResult
```

### Collector registry

Implement a simple in-process registry.

Do not implement dynamic plugin loading.

### First collector

Support:

- configuration validation;
- request timeout;
- bounded retries;
- rate-limit handling where applicable;
- response parsing;
- required raw fields;
- optional raw fields;
- structured error classification.

### Fixtures

Add fixtures for:

- normal response;
- missing optional fields;
- empty response;
- malformed response;
- duplicate job;
- source error.

## Tests

- collector returns valid raw jobs;
- missing optional fields are accepted;
- missing required fields are rejected later as processing errors;
- timeout and retry limits;
- empty source response;
- malformed source response;
- no live source dependency in automated tests.

## Exit criteria

- one source returns raw jobs through the worker;
- collector tests use fixtures;
- source-specific logic remains isolated;
- no second collector has been started.

---

# 9. Phase 5 — Job Processing

## Objective

Convert raw jobs into canonical, deduplicated database records.

## Deliverables

### Normalization

Implement:

- HTML sanitization;
- plain-text conversion;
- title normalization;
- company normalization;
- location normalization;
- employment-type mapping;
- workplace-type mapping;
- canonical URL generation;
- salary parsing where reliable;
- content hash generation.

### Company persistence

Implement conservative company upsert by normalized identity.

### Deduplication

Implement the approved order:

```text
source + external ID
→ source + canonical URL
→ canonical job comparison
→ optional approved similarity
```

### Job persistence

Implement transactional upsert of:

- company;
- canonical job;
- source reference.

### Run statistics

Update:

- discovered;
- created;
- updated;
- duplicates;
- skipped;
- errors.

## Tests

- deterministic normalization;
- safe HTML handling;
- canonical URL normalization;
- source/external ID duplicate;
- canonical URL duplicate;
- multi-source canonical job;
- distinct same-title jobs remain separate;
- material content change updates hash;
- repeated run is idempotent.

## Exit criteria

- first collector creates canonical jobs;
- repeated collection does not create duplicates;
- source references are preserved;
- collection-run statistics are accurate;
- `AC-COLLECT-*`, `AC-NORM-*`, and `AC-DUP-*` pass.

---

# 10. Phase 6 — Requirement Analysis

## Objective

Extract structured requirements from normalized jobs.

## Deliverables

### Deterministic extraction

Implement first:

- explicit German levels;
- language requirement wording;
- years-of-experience patterns;
- known employment-type terms;
- workplace terms;
- known technology dictionary.

### Analysis model

Persist:

- required skills;
- preferred skills;
- language requirements;
- experience;
- seniority;
- education requirements;
- evidence;
- confidence;
- status;
- schema version;
- model/prompt metadata where AI is used.

### Optional AI adapter

Add AI only for unresolved fields.

Implement:

- provider interface;
- structured output schema;
- timeout;
- bounded retry;
- invalid-output handling;
- mocked tests.

Do not call AI for fields already resolved confidently.

### Failure handling

A failed analysis must leave the normalized job available.

## Tests

- deterministic German C1 extraction;
- English-friendly extraction;
- known skill extraction;
- ambiguous field AI fallback;
- invalid AI output rejection;
- analysis failure state;
- evidence persistence;
- no live AI calls in tests.

## Exit criteria

- normalized jobs receive completed or failed analysis state;
- invalid AI output is never stored as completed;
- jobs remain visible after analysis failure;
- `AC-ANALYSIS-*` pass.

---

# 11. Phase 7 — Deterministic Matching

## Objective

Calculate reproducible and explainable job matches.

## Deliverables

### Scoring configuration

Create one versioned configuration containing:

- component weights;
- recommendation thresholds;
- German incompatibility penalties;
- hard filters or caps;
- missing required-skill rules;
- location/workplace rules;
- work-authorization rules.

Do not distribute scoring constants across modules.

### Scoring components

Implement independently testable scorers for:

- skills;
- language;
- experience;
- role;
- employment type;
- location/workplace;
- work authorization.

### Match result

Persist:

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
- analysis version;
- stale state.

### Recalculation

Implement worker processing for stale matches.

## Tests

- same inputs produce same output;
- all scores stay within `0–100`;
- strong skill match;
- missing required skill;
- German C1 versus A1 incompatibility;
- English-friendly job without German penalty;
- recommendation threshold boundaries;
- stale match recalculation.

## Exit criteria

- analyzed jobs receive deterministic matches;
- critical language mismatch is visible;
- score explanations are evidence-based;
- `AC-MATCH-*` pass.

---

# 12. Phase 8 — Dashboard and Job Review

## Objective

Deliver the complete usable personal job-review experience.

## Deliverables

### API

Complete:

```http
GET    /api/v1/jobs
GET    /api/v1/jobs/:jobId
POST   /api/v1/jobs/:jobId/save
DELETE /api/v1/jobs/:jobId/save
POST   /api/v1/jobs/:jobId/hide
DELETE /api/v1/jobs/:jobId/hide
GET    /api/v1/dashboard/summary
```

Support approved:

- search;
- filters;
- sorting;
- pagination;
- saved state;
- hidden state;
- analysis status;
- preferred source reference.

### Frontend

Complete:

```text
/dashboard
/jobs
/jobs/:id
```

Jobs tabs:

```text
All
Strong Matches
Saved
Hidden
Not Analyzed
```

Implement:

- job cards;
- score/recommendation display;
- German requirement badge;
- matched skills;
- main concern;
- details;
- source references;
- save and hide;
- loading, empty, and error states;
- responsive behaviour;
- keyboard accessibility.

### URL state

Persist:

- search;
- filters;
- sort;
- selected tab;
- page.

## Tests

- job-list API filters;
- sorting;
- pagination;
- job details;
- saved-state idempotency;
- hidden-state behaviour;
- no zero score for not analyzed;
- URL-state persistence;
- responsive critical flows;
- keyboard actions.

## Exit criteria

- the full first-source vertical slice is usable;
- the user can identify relevant jobs quickly;
- save and hide persist after reload;
- `AC-DASH-*`, `AC-QUERY-*`, `AC-DETAIL-*`, `AC-STATE-*`, and UX criteria pass.

---

# 13. Phase 9 — Scheduling and Reliability

## Objective

Make the first-source workflow operate reliably without manual intervention.

## Deliverables

### Scheduler

Implement per-source cron scheduling.

### Concurrency

Apply bounded:

- source concurrency;
- request concurrency where applicable;
- AI concurrency.

### Recovery

Implement:

- heartbeat threshold;
- abandoned-run recovery;
- bounded run retries;
- safe restart behaviour;
- source failure isolation;
- job failure isolation.

### Activity and expiry

Implement basic:

- expiry-date inactivation;
- source-confirmed removal where supported;
- inactive-job exclusion from default views.

Do not implement complex reconciliation until a source requires it.

### Backup

Document and test:

- PostgreSQL backup;
- restore command;
- backup rotation.

## Tests

- scheduled pending-run creation;
- no overlapping source runs;
- worker restart recovery;
- source failure isolation;
- job failure isolation;
- inactive-job default exclusion;
- backup/restore procedure verification where practical.

## Exit criteria

- first source runs automatically;
- unexpected worker restart does not create duplicate jobs;
- failures remain visible and recoverable;
- operational acceptance criteria pass.

---

# 14. Phase 10 — Additional Sources

## Objective

Add more sources without changing the stable core pipeline.

## Rule

Add one collector per implementation cycle.

For each new source:

1. define source-specific configuration;
2. add collector implementation;
3. add fixtures;
4. add unit tests;
5. verify normalization;
6. verify deduplication against existing sources;
7. run the critical integration flow;
8. update supported-source documentation.

Do not copy and modify shared business logic inside collectors.

## Exit criteria for each source

- collector contract implemented;
- fixtures cover normal and failure cases;
- source respects access restrictions;
- repeated collection is idempotent;
- cross-source duplicates are handled;
- no regression in existing collectors.

---

# 15. Phase 11 — Production Hardening

## Objective

Prepare the personal application for stable deployment.

## Deliverables

### Access protection

Choose one approved approach:

- private VPN;
- reverse-proxy basic authentication;
- simple single-user login.

Do not implement public registration or RBAC.

### Networking

- HTTPS;
- restricted CORS;
- database not publicly exposed;
- production environment validation.

### Operations

- production Docker Compose;
- restart policies;
- persistent PostgreSQL volume;
- logs;
- health check;
- backup schedule;
- restore documentation.

### Security review

Verify:

- no committed secrets;
- no secrets in logs;
- scraped content sanitized;
- API errors hide internals;
- source configuration excludes secrets.

### Final validation

Run:

- formatter;
- lint;
- type check;
- unit tests;
- integration tests;
- E2E;
- production build;
- migration on clean database;
- backup and restore check.

## Exit criteria

- release acceptance gate in `07-ACCEPTANCE-CRITERIA.md` passes;
- no critical or high-severity known defect remains;
- deployment and recovery are documented;
- no out-of-scope module exists.

---

# 16. Recommended Milestones

## Milestone 1 — Foundation Ready

Includes Phases 0–3.

Outcome:

```text
services run
profile works
sources work
database-backed collection runs work
```

## Milestone 2 — First Source Ingested

Includes Phases 4–5.

Outcome:

```text
one source
→ normalized canonical jobs
→ no duplicates
```

## Milestone 3 — Matching Ready

Includes Phases 6–7.

Outcome:

```text
job requirements
→ deterministic scores
→ explanations
```

## Milestone 4 — Usable MVP

Includes Phase 8.

Outcome:

```text
ranked dashboard
search and filters
save and hide
job details
```

## Milestone 5 — Personal Production Release

Includes Phases 9 and 11.

Outcome:

```text
scheduled reliable collection
protected deployment
backup and recovery
```

Phase 10 continues incrementally after the first source is stable.

---

# 17. Coding-Agent Task Size

A coding-agent task should normally fit one of these sizes.

## Small task

Examples:

- add one validation rule;
- add one filter;
- fix one parser;
- add one index migration.

Expected scope:

```text
one focused change
tests
documentation only if behaviour changes
```

## Medium task

Examples:

- profile API;
- source form;
- one scoring component;
- save/hide endpoints.

Expected scope:

```text
database/API/UI as needed
unit and integration tests
acceptance criteria verification
```

## Large task

Examples:

- first collector;
- normalization and deduplication;
- requirement analysis;
- full Jobs page.

Large tasks must be split into ordered sub-tasks before coding.

Do not ask one coding-agent task to implement the entire product.

---

# 18. Standard Task Packet

Each implementation task should include:

```md
# Task

## Objective

## Phase

## Related Requirements

## Related Acceptance Criteria

## Relevant Documents

## In Scope

## Out of Scope

## Expected Files or Modules

## Tests Required

## Definition of Done
```

The coding agent must not infer a new feature merely because it appears useful.

---

# 19. Phase Completion Report

At the end of each phase, report:

```md
## Phase Completed

## Delivered

## Requirement Coverage

## Acceptance Criteria Passed

## Validation

- Format:
- Lint:
- Type check:
- Unit tests:
- Integration tests:
- E2E:
- Build:
- Migration:

## Known Limitations

## Deferred Work

## Documents Updated
```

Do not mark a phase complete when required validation is unverified.

---

# 20. Dependency Rules

Use these dependencies:

```text
Phase 0
  ↓
Phase 1
  ↓
Phase 2 and Phase 3
  ↓
Phase 4
  ↓
Phase 5
  ↓
Phase 6
  ↓
Phase 7
  ↓
Phase 8
  ↓
Phase 9
  ↓
Phase 11
```

Phase 10 may begin only after Phase 8 is stable.

Do not:

- build matching before profile and analysis exist;
- build final dashboard scoring before matching exists;
- add multiple collectors before deduplication is proven;
- add scheduling before manual collection is reliable;
- deploy publicly before access protection and backups are ready.

---

# 21. Deferred Decisions

The following decisions may be made when their phase begins:

- first collector source;
- AI provider and model;
- exact scoring weights and thresholds;
- public deployment access method;
- exact collection schedules;
- retention period for old collection-run errors.

Record material decisions in:

```text
docs/decisions/architecture-decisions.md
docs/decisions/assumptions.md
```

Do not block earlier phases on decisions that are not yet needed.

---

# 22. Roadmap Non-Goals

This roadmap does not include:

- multi-user accounts;
- notifications;
- email digests;
- application tracking;
- interview tracking;
- resume tailoring;
- cover-letter generation;
- browser extensions;
- recruiter outreach;
- auto-apply;
- billing;
- Kubernetes;
- microservices;
- Elasticsearch.

These must not be added as “future-ready” infrastructure during the approved phases.

---

# 23. Final Delivery Definition

The initial Job Discovery Matcher release is complete when the user can:

```text
configure one profile
→ configure one or more approved sources
→ collect jobs manually and on schedule
→ avoid duplicates
→ extract requirements
→ receive deterministic match scores
→ review ranked jobs
→ search and filter
→ open original listings
→ save and hide jobs
→ review collection failures
```

The product must run through Docker Compose and satisfy the release gate in `07-ACCEPTANCE-CRITERIA.md`.

This roadmap is the approved implementation order.

Do not change phase boundaries or add infrastructure without a documented requirement.
