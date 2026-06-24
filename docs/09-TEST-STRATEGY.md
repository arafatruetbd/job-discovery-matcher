# Test Strategy

**Project:** Job Discovery Matcher  
**Document:** `09-TEST-STRATEGY.md`  
**Version:** 1.0  
**Status:** Approved testing baseline  
**Audience:** AI coding agents, developers, and reviewers  
**Scope:** Single-user personal web application

---

## 1. Purpose

This document defines how Job Discovery Matcher shall be tested.

The strategy focuses on the approved product workflow:

```text
candidate profile
→ job source
→ collection run
→ normalization
→ deduplication
→ requirement analysis
→ deterministic matching
→ dashboard
→ save and hide
```

The goal is to catch failures where they are cheapest to fix while keeping the test suite practical and maintainable.

---

## 2. Testing Principles

### 2.1 Test behaviour, not implementation details

Tests should verify observable behaviour, business rules, contracts, and persisted results.

Avoid tests that fail only because internal method names or component structure changed.

### 2.2 Keep tests deterministic

Automated tests must not depend on:

- live job websites;
- live AI providers;
- current internet availability;
- real production credentials;
- production databases;
- real system time without control.

### 2.3 Use realistic fixtures

Collectors and AI parsing must be tested with saved HTML or JSON fixtures that represent real source structures.

### 2.4 Test the important paths deeply

Prioritize:

- duplicate prevention;
- language extraction;
- deterministic scoring;
- worker-run coordination;
- save and hide state;
- safe failure handling.

### 2.5 Keep the suite proportional

Do not create a large testing framework for a small personal application.

Use the minimum set of tools needed to cover:

```text
unit
integration
API
frontend component
end-to-end
```

---

## 3. Test Scope

### In scope

- shared validation and utility functions;
- database constraints and migrations;
- profile behaviour;
- job-source configuration;
- collection-run state transitions;
- worker claim and recovery;
- collector parsing;
- normalization;
- deduplication;
- requirement analysis;
- AI output validation;
- deterministic matching;
- API contracts;
- frontend forms and interactions;
- dashboard filters and state;
- critical end-to-end workflow;
- security-sensitive input handling;
- Docker Compose startup verification.

### Out of scope for automated testing

- load testing at enterprise scale;
- visual regression infrastructure;
- cross-browser matrix beyond the supported baseline;
- live third-party job-site testing in CI;
- live AI-provider testing in CI;
- penetration testing automation;
- chaos engineering;
- mobile application testing.

Small manual smoke tests may be used for live source verification outside CI.

---

## 4. Recommended Test Tools

Use a small, consistent toolset.

### Backend and shared packages

```text
Jest
Supertest
Prisma test database
```

### Frontend

```text
Jest
React Testing Library
@testing-library/user-event
```

### End-to-end

```text
Playwright
```

### Test database

Use a dedicated PostgreSQL database started through Docker Compose.

Do not run integration tests against the development or production database.

### Mocking

Use built-in Jest mocks or small explicit test doubles.

Do not introduce a large mocking framework unless a real need appears.

---

## 5. Test Levels

# 5.1 Unit Tests

Unit tests cover deterministic logic without network or database access.

Required unit-test areas:

```text
profile validation
skill normalization
URL canonicalization
title/company/location normalization
employment-type mapping
workplace-type mapping
language extraction
experience extraction
content hashing
duplicate comparison rules
AI output schema validation
score components
recommendation thresholds
penalties and caps
error classification
```

### Examples

- `German C1 required` maps to `REQUIRED` and `C1`;
- an unknown workplace phrase maps to `UNKNOWN`;
- the same scoring input returns the same result;
- every score remains between `0` and `100`;
- German C1 versus profile A1 applies the expected cap;
- duplicate normalized skills are rejected.

### Unit-test rule

Business scoring and normalization must be testable without NestJS, Prisma, or React.

---

# 5.2 Database Tests

Database tests verify migrations, constraints, transactions, and query behaviour.

Required areas:

- migrations apply to an empty database;
- unique profile skill constraint;
- unique source/external job ID;
- unique source/canonical URL;
- one current analysis per job;
- one current match per job/profile;
- active collection-run uniqueness;
- cascade behaviour;
- restricted source deletion;
- saved and hidden timestamp behaviour;
- dashboard indexes exist where required.

### Migration test

At minimum:

```text
create clean test database
→ apply all migrations
→ run schema verification tests
```

Do not use `prisma db push` as the production migration test.

---

# 5.3 Repository and Service Integration Tests

Integration tests verify real module behaviour with PostgreSQL.

Required flows:

### Profile

```text
PUT /profile
→ profile stored
→ skills stored
→ profile version updated
→ matches marked stale
```

### Manual run

```text
POST /job-sources/:id/run
→ PENDING run created
→ overlapping active run rejected
```

### Worker claim

```text
PENDING run
→ worker claims once
→ status RUNNING
→ heartbeat recorded
```

### Job upsert

```text
raw job
→ normalized job
→ company upsert
→ canonical job upsert
→ source reference upsert
```

### Analysis persistence

```text
validated analysis
→ job_analysis upsert
→ existing match marked stale
```

### Match persistence

```text
profile + completed analysis
→ deterministic match
→ job_match upsert
→ stale false
```

---

# 5.4 Collector Contract Tests

Every collector must pass the same contract suite.

The contract suite should verify:

- configuration validation;
- required raw fields;
- optional-field handling;
- empty source response;
- malformed source response;
- timeout classification;
- rate-limit classification;
- source-unavailable classification;
- stable external IDs;
- original URL preservation;
- no live network use in tests.

Collector-specific fixtures belong under:

```text
fixtures/collectors/<source>/
```

Recommended fixtures:

```text
normal-response.json
empty-response.json
missing-optional-fields.json
malformed-response.json
duplicate-jobs.json
changed-structure.json
```

For HTML collectors:

```text
normal-page.html
empty-page.html
changed-markup.html
unsafe-content.html
```

---

# 5.5 Requirement Analysis Tests

Requirement-analysis tests must separate deterministic parsing from AI fallback.

### Deterministic parser tests

Cover:

- explicit CEFR levels;
- German required, preferred, optional, or not mentioned;
- English requirement;
- years-of-experience patterns;
- employment type;
- workplace type;
- known technologies;
- ambiguous text returning `UNKNOWN`.

### AI adapter tests

Use recorded mock responses.

Cover:

- valid structured response;
- invalid JSON;
- missing required fields;
- unsupported enum;
- timeout;
- retry limit;
- provider error;
- low-confidence result.

### Safety rule

Invalid AI output must never be persisted as `COMPLETED`.

---

# 5.6 Matching Tests

Matching tests are high priority.

Required scenarios:

- exact same input produces the same result;
- all score values remain within `0–100`;
- strong skill fit;
- missing required skill;
- preferred skill missing;
- experience below minimum;
- matching target role;
- employment-type mismatch;
- remote preference versus on-site role;
- location compatibility;
- German C1 required versus profile A1;
- English required with German optional;
- recommendation threshold boundaries;
- critical incompatibility cap;
- scoring version persisted;
- profile and analysis versions persisted;
- stale match recalculated.

Use table-driven tests for scoring boundaries.

Example:

```text
score 85 → STRONG_MATCH
score 84 → GOOD_MATCH
```

Use the actual approved thresholds from scoring configuration.

---

# 5.7 API Contract Tests

API tests must verify requests and responses against `05-API-CONTRACT.md`.

Required endpoint groups:

```text
/profile
/job-sources
/jobs
/collector-runs
/dashboard
/health
```

For each endpoint, cover as applicable:

- successful response;
- validation failure;
- resource not found;
- conflict;
- idempotency;
- pagination;
- filtering;
- sorting;
- standard error response;
- no internal error leakage.

### Examples

- saving an already saved job succeeds without duplicate state;
- hiding an already hidden job remains idempotent;
- disabled source run returns `SOURCE_DISABLED`;
- overlapping run returns `ACTIVE_COLLECTION_RUN_EXISTS`;
- invalid page size returns `VALIDATION_ERROR`;
- reset profile keeps jobs but removes matches.

---

# 5.8 Frontend Component Tests

Frontend tests should verify user-visible behaviour.

Required areas:

### Profile

- existing values load into the form;
- invalid fields show errors;
- valid submission calls the API;
- failed submission preserves entered values;
- reset requires confirmation;
- cancel reset keeps profile.

### Job card

- score and recommendation render;
- Not Analyzed does not render `0%`;
- German requirement is visible;
- matched skills and main concern render;
- save and hide actions work;
- action buttons do not trigger card navigation.

### Jobs filters

- selecting tabs updates URL;
- filters produce expected API query;
- Clear All removes active filters;
- sorting updates URL;
- pagination updates URL;
- URL state restores after reload.

### Sources

- add/edit form validation;
- enabled state display;
- Run Now queues a run;
- active run disables duplicate action;
- conflict error is displayed.

### Collection runs

- statuses render correctly;
- running state polls;
- polling stops on terminal status;
- retry appears only when allowed.

---

# 5.9 End-to-End Tests

Use Playwright against the running test environment.

## Critical E2E flow

```text
start clean environment
→ create candidate profile
→ create supported test source
→ queue manual run
→ worker processes fixture
→ jobs are stored
→ duplicate fixture does not create duplicate job
→ analysis completes
→ matches are calculated
→ jobs appear in ranked order
→ search and filter work
→ open job details
→ save one job
→ hide one job
→ reload page
→ saved and hidden states persist
```

## Additional E2E scenarios

### No profile

- dashboard shows profile-required state;
- jobs may still be visible;
- no fake scores are shown.

### Analysis failure

- job remains visible;
- Not Analyzed or failed state is shown;
- original job link remains usable.

### Source failure

- failed run is visible;
- another source can still complete.

### Profile reset

- confirmation required;
- profile removed;
- jobs retained;
- scores no longer shown as current.

Keep the E2E suite small and focused.

---

## 6. Test Data Strategy

### 6.1 Test fixtures

Use static files for:

- job-source responses;
- HTML pages;
- AI responses;
- expected normalized jobs;
- candidate profiles;
- scoring scenarios.

### 6.2 Builders

Use small builders for repeated domain setup:

```text
ProfileBuilder
JobBuilder
JobAnalysisBuilder
JobSourceBuilder
CollectorRunBuilder
```

Do not create a complex fixture framework.

### 6.3 Identifiers

Use deterministic UUIDs where readable test assertions benefit.

### 6.4 Time

Use fixed clocks or fake timers for:

- publication age;
- collection timestamps;
- heartbeat expiry;
- schedule calculations;
- saved/hidden timestamps.

### 6.5 Database isolation

Each integration-test file or suite must start from known state.

Use one of:

- transaction rollback;
- table cleanup;
- fresh schema/database for the suite.

Choose one consistent strategy.

---

## 7. Mocking Strategy

Mock only external boundaries.

Mock:

- HTTP calls to job sources;
- AI-provider calls;
- system clock where needed;
- external URL opening in frontend tests.

Do not mock:

- normalization when testing collector-to-job integration;
- Prisma repositories in database integration tests;
- scoring functions in match integration tests;
- API clients in E2E tests.

Prefer realistic fakes over large nested mocks.

---

## 8. Test Environments

### Local unit environment

No database or Docker required.

Runs:

```text
unit tests
frontend component tests
schema validation tests
```

### Local integration environment

Requires test PostgreSQL.

Runs:

```text
database tests
API integration tests
worker integration tests
```

### E2E environment

Runs:

```text
web
api
worker
postgres
fixture-backed source adapter or mocked HTTP server
```

### Production

Automated tests must never write to production.

Production verification is limited to controlled smoke checks.

---

## 9. Suggested Test Commands

Exact package-manager syntax may vary, but the repository should expose consistent root commands.

```json
{
  "scripts": {
    "test": "pnpm test:unit",
    "test:unit": "run unit/component tests that do not require PostgreSQL",
    "test:integration": "run database-backed integration tests against the local test PostgreSQL",
    "test:e2e": "run Docker Compose smoke tests",
    "test:coverage": "run unit/component coverage report",
    "test:ci": "run lint, typecheck, unit tests, integration tests, and build"
  }
}
```

The coding agent must document the actual commands in the root `README.md`.

Current local integration setup:

```bash
docker compose -f docker-compose.test.yml up -d postgres-test
pnpm test:integration
```

The integration command loads `.env.test` if present and otherwise uses
`postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test`.
It applies database migrations before running the database and API suites, and
it rejects database URLs that do not point to a local test database.

---

## 10. Coverage Guidance

Coverage is a guardrail, not the main quality measure.

Recommended minimums:

| Area                            | Minimum guidance |
| ------------------------------- | ---------------: |
| Scoring and business rules      |              90% |
| Normalization and deduplication |              85% |
| API and worker services         |              75% |
| Frontend feature logic          |              70% |
| Overall project                 |              75% |

Do not add low-value tests only to increase coverage.

Critical business branches must be tested even when global coverage already passes.

---

## 11. CI Quality Gate

The required CI sequence is:

```text
install
→ format check
→ lint
→ type check
→ unit tests
→ integration tests
→ production build
```

Run E2E tests:

- on pull requests when execution time is acceptable;
- before release;
- after changes to critical workflows.

A change must not be considered complete when:

- required tests fail;
- tests were skipped without explanation;
- migrations fail;
- the production build fails;
- fixtures no longer represent the parser contract.

---

## 12. Phase-Based Test Requirements

# Phase 0 — Foundation

Required:

- environment validation;
- health endpoint;
- workspace build.

# Phase 1 — Database

Required:

- migrations;
- constraints;
- indexes;
- deletion behaviour.

# Phase 2 — Profile

Required:

- validation;
- create/update/reset;
- profile version;
- stale-match marking;
- profile form.

# Phase 3 — Sources and runs

Required:

- source validation;
- pending-run creation;
- active-run conflict;
- worker claim;
- retry rules.

# Phase 4 — First collector

Required:

- collector contract suite;
- fixture parsing;
- failure classification;
- timeout/retry behaviour.

# Phase 5 — Job processing

Required:

- normalization;
- sanitization;
- deduplication;
- content hash;
- idempotent upsert.

# Phase 6 — Analysis

Required:

- deterministic extraction;
- AI schema validation;
- failure preservation;
- evidence storage.

# Phase 7 — Matching

Required:

- component scores;
- thresholds;
- penalties;
- caps;
- reproducibility;
- stale recalculation.

# Phase 8 — Dashboard

Required:

- API filters;
- job card;
- job details;
- URL state;
- save/hide;
- critical E2E.

# Phase 9 — Reliability

Required:

- scheduling;
- abandoned-run recovery;
- concurrency;
- source isolation;
- expiry behaviour.

# Phase 10 — Additional sources

Every new source must pass the shared collector contract suite.

# Phase 11 — Production hardening

Required:

- clean migration;
- full CI;
- E2E;
- Docker Compose smoke test;
- backup/restore verification.

---

## 13. Manual Testing

Manual testing is appropriate for:

- first verification against a live approved job source;
- responsive layout review;
- keyboard navigation;
- screen-reader spot checks;
- production deployment smoke check;
- original external URL behaviour;
- visual clarity of German-language warnings.

Manual checks must be documented for release-critical behaviour not covered automatically.

---

## 14. Live Source Smoke Testing

Live source tests must not run in normal CI.

A controlled smoke test may verify:

- source endpoint is reachable;
- collector configuration is valid;
- a small number of jobs can be collected;
- source structure has not changed.

Rules:

- use low request volume;
- respect source limits;
- do not bypass protections;
- do not persist test secrets;
- do not run against sources without approved collection access.

---

## 15. Defect Severity

### Critical

- data loss;
- secrets exposed;
- unsafe scraped script rendered;
- duplicate creation on every run;
- complete collection pipeline unusable;
- production migration failure.

### High

- incorrect German incompatibility handling;
- deterministic score not reproducible;
- source failure stops all sources;
- saved or hidden state not persisted;
- worker claims same run twice.

### Medium

- one filter returns incorrect results;
- one source parser misses optional fields;
- stale score indicator missing;
- responsive layout issue affecting one screen.

### Low

- cosmetic spacing;
- minor wording;
- non-blocking visual inconsistency.

No Critical or High defect may remain open for the initial release.

---

## 16. Test Completion Report

At the end of each task, the coding agent must report:

```md
## Tests Added

- ...

## Tests Run

- Unit:
- Integration:
- E2E:
- Build:

## Results

- Passed:
- Failed:
- Skipped:

## Unverified Areas

- ...

## Test Fixtures Added or Updated

- ...
```

Do not state that tests passed unless they were executed.

---

## 17. Release Test Gate

The initial release is test-approved only when:

- profile tests pass;
- source and run coordination tests pass;
- first collector contract tests pass;
- normalization and deduplication tests pass;
- analysis tests pass;
- deterministic matching tests pass;
- API contract tests pass;
- frontend critical-component tests pass;
- the critical E2E flow passes;
- Docker Compose smoke test passes;
- clean migrations pass;
- no Critical or High defect remains;
- automated tests use no live job site or live AI dependency.

---

## 18. Explicit Non-Goals

Do not add testing infrastructure for:

- enterprise load testing;
- distributed tracing validation;
- Kubernetes;
- microservices;
- notification delivery;
- application tracking;
- multi-user permissions;
- billing;
- mobile applications;
- large screenshot-regression suites.

Add new test categories only when a real approved feature requires them.

---

## 19. Final Testing Boundary

The approved test strategy proves that the application can:

```text
store one profile
→ collect from an approved source
→ normalize and deduplicate
→ analyze requirements
→ calculate deterministic matches
→ display ranked jobs
→ search and filter
→ save and hide
→ recover from expected failures
```

This is the complete initial testing scope.
