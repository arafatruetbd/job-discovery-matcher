# Architecture Design

**Project:** Job Discovery Matcher  
**Document:** `03-ARCHITECTURE-DESIGN.md`  
**Version:** 1.1  
**Status:** Implementation baseline  
**Audience:** AI coding agents and human reviewers  
**Architecture style:** Modular monolith with one background worker  
**Scope:** Single-user personal application

---

## 1. Purpose

This document defines the implementation architecture for Job Discovery Matcher.

```text
collect jobs
→ normalize and deduplicate
→ extract requirements
→ compare with one candidate profile
→ calculate deterministic scores
→ show ranked jobs
```

This document combines the architecture details needed by the coding agent without introducing unnecessary enterprise complexity.

---

## 2. Scope

### In scope

- one candidate profile;
- configurable sources;
- manual and scheduled collection;
- API and permitted HTML collectors;
- normalization;
- deduplication;
- requirement extraction;
- deterministic matching;
- dashboard, search, and filters;
- saved and hidden states;
- collection-run history;
- recoverable retries.

### Out of scope

- multi-user registration;
- roles or RBAC;
- admin dashboards;
- notifications;
- application tracking;
- extension integration;
- resume or cover-letter features;
- auto-apply;
- billing;
- microservices;
- Kubernetes;
- Elasticsearch;
- event sourcing;
- CQRS.

---

## 3. Architecture Drivers

### Single user

The system stores one profile and does not need tenant isolation.

### Unreliable external sources

Collectors must tolerate network failures, rate limits, changed HTML, and missing fields.

### Asynchronous processing

Collection and analysis must not block dashboard requests.

### Explainable matching

AI may extract requirements, but deterministic rules produce the final score.

### Simplicity

The system should run on one machine or a small server using Docker Compose.

---

## 4. Approved Architecture

Use:

```text
Next.js web
NestJS API
NestJS worker
PostgreSQL
```

The API and worker coordinate through PostgreSQL collection-run records.

```text
API creates PENDING run
→ worker claims PENDING run
→ worker processes source
→ worker updates run status
```

There is no direct API-to-worker process call.

Redis and BullMQ are not part of the initial baseline. Add them only through an approved architecture decision when durable queueing or more advanced concurrency is genuinely required.

---

## 5. System Context

```mermaid
flowchart LR
    U[Project Owner] --> W[Next.js Dashboard]
    W --> A[NestJS API]
    A --> DB[(PostgreSQL)]

    WK[NestJS Worker] --> DB
    WK --> S1[Job Source A]
    WK --> S2[Job Source B]
    WK --> AI[AI Provider]
```

### User

- updates the profile;
- configures sources;
- starts manual runs;
- reviews jobs;
- searches and filters;
- saves or hides jobs.

### Worker

- claims pending runs;
- collects jobs;
- normalizes and deduplicates;
- analyzes requirements;
- calculates matches;
- records run statistics and errors.

---

## 6. Runtime Components

### `web`

Responsibilities:

- dashboard;
- jobs list and details;
- profile form;
- source configuration;
- collection-run status;
- saved and hidden filters.

### `api`

Responsibilities:

- REST endpoints;
- request validation;
- profile management;
- source configuration;
- job queries;
- save/hide actions;
- creation of pending manual runs;
- collection-run reads;
- dashboard summary.

### `worker`

Responsibilities:

- schedule due sources;
- claim pending runs;
- execute collectors;
- normalize jobs;
- deduplicate jobs;
- analyze requirements;
- calculate matches;
- recover abandoned runs;
- update collection-run state.

### `postgres`

Stores:

- profile;
- profile skills;
- sources;
- companies;
- jobs;
- source references;
- analyses;
- matches;
- saved and hidden state;
- collector runs and errors.

---

## 7. Repository Structure

```text
job-discovery-matcher/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   └── lib/
│   ├── api/
│   │   └── src/
│   │       ├── profile/
│   │       ├── job-sources/
│   │       ├── jobs/
│   │       ├── matching/
│   │       ├── collector-runs/
│   │       ├── dashboard/
│   │       └── common/
│   └── worker/
│       └── src/
│           ├── scheduler/
│           ├── collectors/
│           ├── normalization/
│           ├── analysis/
│           ├── matching/
│           └── processing/
├── packages/
│   ├── database/
│   ├── shared/
│   └── config/
├── fixtures/
│   ├── collectors/
│   └── ai/
├── docs/
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

Rules:

- source-specific parsing stays in worker collectors;
- shared DTOs and enums stay in `packages/shared`;
- Prisma schema stays in `packages/database`;
- business logic does not belong in controllers or React components;
- do not create packages for trivial utilities.

---

## 8. API Modules

### Profile

Responsibilities:

- get profile;
- update profile;
- reset profile;
- validate fields;
- expose a matching-ready representation.

### Job Sources

Responsibilities:

- create and update sources;
- enable or disable;
- validate configuration;
- request manual runs.

### Jobs

Responsibilities:

- query jobs;
- apply filters and sorting;
- paginate;
- return details;
- save/unsave;
- hide/unhide.

### Matching

Responsibilities:

- return stored match results;
- expose explanations;
- centralize deterministic scoring;
- mark and recalculate stale matches.

### Collector Runs

Responsibilities:

- create pending runs;
- return run history and details;
- allow retry of recoverable failed runs.

This is personal operational functionality, not an admin module.

### Dashboard

Responsibilities:

- return summary counts;
- return latest collection status;
- return top matches.

---

## 9. Worker Modules

### Scheduler

Use:

```text
NestJS Schedule
+
database-backed collection runs
```

The scheduler:

- finds due enabled sources;
- creates pending runs;
- avoids overlapping active runs;
- applies bounded source concurrency.

### Collector Registry

Use a simple in-process registry.

````ts
interface CollectorContext {
  /** ID of the collector run this collection belongs to. */
  collectorRunId: string

  /** ID of the configured job source being collected. */
  sourceId: string

  /** Structured logger scoped to this collection run. */
  logger: Logger

  /** Maximum milliseconds to wait for a single HTTP request. */
  requestTimeoutMs: number

  /** Maximum number of retries for recoverable request failures. */
  maxRetries: number

  /** Minimum delay in milliseconds between requests to the same source. */
  requestDelayMs: number

  /** AbortSignal to support graceful worker shutdown. */
  signal: AbortSignal
}

interface JobCollector {
  readonly type: JobSourceType

  validateConfiguration(
    source: JobSourceConfig
  ): Promise<CollectorValidationResult>

  collect(
    source: JobSourceConfig,
    context: CollectorContext
  ): Promise<RawJob[]>
}

Do not implement dynamic plugin loading.

### Collector Implementations

Add one source at a time.

Possible examples:

```text
GreenhouseCollector
LeverCollector
PersonioCollector
CompanyCareerPageCollector
````

Each collector must:

- return the common raw-job format;
- preserve source IDs and URLs;
- handle missing optional fields;
- respect rate limits and timeouts;
- be testable with fixtures.

### Normalization

Responsibilities:

- sanitize HTML;
- normalize whitespace, title, company, and location;
- map employment and workplace types;
- canonicalize URLs;
- calculate content hash.

### Deduplication

Check in this order:

1. source ID and external job ID;
2. canonical URL;
3. normalized company, title, and location;
4. description similarity — optional, deferred to a later approved decision.

Steps 1–3 are required for the initial release.
Step 4 may be introduced if duplicate jobs from sources without stable external IDs become a significant problem.

Repeated collection must be idempotent.

Only rerun analysis after material changes or failed/outdated analysis.

### Requirement Analysis

Use:

```text
deterministic extraction
→ AI only for unresolved fields
```

AI output must be schema-validated.

### Matching

The worker loads:

```text
active candidate profile
+
analyzed job
```

It calculates:

- skill score;
- language score;
- experience score;
- role score;
- employment-type score;
- location/workplace score;
- work-authorization score where relevant.

Scoring constants belong in one versioned configuration.

---

## 10. Processing Workflow

```mermaid
flowchart TD
    A[Scheduler or manual request] --> B[Create PENDING run]
    B --> C[Worker claims run]
    C --> D[Load source]
    D --> E[Select collector]
    E --> F[Collect raw jobs]
    F --> G[Normalize]
    G --> H[Find duplicate]
    H --> I{Existing job?}
    I -- No --> J[Insert job]
    I -- Yes --> K[Update job]
    J --> L[Analyze requirements]
    K --> M{Material change?}
    M -- Yes --> L
    M -- No --> N[Reuse analysis]
    L --> O[Validate analysis]
    O --> P[Calculate match]
    N --> P
    P --> Q[Persist match]
    Q --> R[Update run statistics]
```

The API never scrapes directly.

---

## 11. Manual Run Sequence

```mermaid
sequenceDiagram
    actor User
    participant Web
    participant API
    participant DB
    participant Worker

    User->>Web: Run source
    Web->>API: POST /job-sources/:id/run
    API->>DB: Insert PENDING run
    API-->>Web: Return run ID
    Worker->>DB: Claim PENDING run
    Worker->>Worker: Collect and process
    Worker->>DB: Update progress/status
    Web->>API: GET /collector-runs/:id
    API->>DB: Read run
    API-->>Web: Return status
```

---

## 12. Profile Change Workflow

```mermaid
flowchart TD
    A[Profile updated] --> B[Persist profile]
    B --> C[Increment profile version]
    C --> D[Mark matches stale]
    D --> E[Worker recalculates active jobs]
    E --> F[Dashboard shows new rankings]
```

Resetting the profile disables matching until a valid profile exists.

Recalculation does not happen inside the profile-update HTTP request.

---

## 13. Frontend Architecture

Routes:

```text
/dashboard
/jobs
/jobs/:id
/profile
/sources
/collection-runs
```

There is no separate Settings route.

Saved, Hidden, Strong Matches, and Not Analyzed are tabs or filters inside `/jobs`.

Use:

- TanStack Query for server state;
- React Hook Form for forms;
- URL parameters for filters, sorting, and pagination;
- local state for modals and temporary UI.

Do not add Redux or Zustand without a demonstrated need.

The frontend never recalculates business scores.

---

## 14. API Boundary

Detailed contracts belong in `05-API-CONTRACT.md`.

Expected groups:

```text
/profile
/job-sources
/jobs
/collector-runs
/dashboard
/health
```

Examples:

```http
GET    /profile
PUT    /profile
DELETE /profile

GET    /job-sources
POST   /job-sources
PATCH  /job-sources/:id
POST   /job-sources/:id/run

GET    /jobs
GET    /jobs/:id
POST   /jobs/:id/save
DELETE /jobs/:id/save
POST   /jobs/:id/hide
DELETE /jobs/:id/hide

GET    /collector-runs
GET    /collector-runs/:id
POST   /collector-runs/:id/retry

GET    /dashboard/summary
GET    /health
```

`DELETE /profile` means reset the single profile and disable matching until a valid profile is recreated.

---

## 15. Database Guidance

The ERD is authoritative.

For the single-user scope, prefer a simple model.

Expected tables:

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

Saved and hidden state are stored directly on `jobs` as nullable timestamps:

```text
saved_at  — non-null means saved
hidden_at — non-null means hidden
```

AI metadata may remain on `job_analyses`.

Separate saved, hidden, or AI-run tables are optional only when history or multiple attempts are required.

Use PostgreSQL indexes before adding a separate search engine.

---

## 16. Scheduling and Concurrency

Initial defaults:

```text
source concurrency: 2
AI concurrency: small configurable value
requests per source: source-specific
```

Avoid uncontrolled `Promise.all` over large job sets.

On worker startup:

- detect abandoned `RUNNING` runs;
- mark or retry them according to recovery rules;
- preserve idempotency;
- continue other due sources.

---

## 17. Error Handling

Classify collector errors:

```text
INVALID_CONFIGURATION
ACCESS_DENIED
RATE_LIMITED
TIMEOUT
PARSE_FAILED
SOURCE_UNAVAILABLE
UNEXPECTED_RESPONSE
UNKNOWN_ERROR
```

Retry only recoverable failures.

One malformed job must not fail the entire source run.

If AI fails:

- keep the normalized job;
- mark analysis failed or pending;
- allow retry;
- display the job as not analyzed.

---

## 18. Logging and Health

Use structured logs with:

```text
timestamp
level
service
event
sourceId
collectorRunId
jobId
durationMs
result
errorCode
```

Initial operations require only:

- application logs;
- `/health`;
- collection-run history;
- database backups.

Do not add a full monitoring platform initially.

---

## 19. Configuration

Use validated environment variables for:

```text
application
database
AI provider
scraping defaults
scheduler
logging
```

Secrets remain in environment configuration.

Non-secret source configuration belongs in the database.

---

## 20. Security

### Local-only

- no full authentication module;
- bind services safely;
- do not expose PostgreSQL publicly.

### Internet-accessible

Use one simple approved protection method:

- reverse-proxy basic auth;
- single-user login;
- private VPN.

Do not implement public registration or RBAC.

Always use HTTPS, restricted CORS, input validation, sanitized HTML, and protected secrets.

---

## 21. Testing

### Fixtures

```text
fixtures/collectors/<source>/
```

Cover:

- normal listing;
- missing optional fields;
- empty result;
- changed structure;
- duplicate listing.

### Unit

- normalizers;
- canonical URL logic;
- duplicate rules;
- language extraction;
- scoring;
- recommendation classification;
- AI output validation.

### Integration

```text
collector fixture
→ normalized job
→ database upsert
→ analysis
→ match
```

### E2E

```text
update profile
→ run source
→ process jobs
→ open dashboard
→ filter
→ save one job
→ hide one job
```

---

## 22. Deployment

Docker Compose services:

```yaml
services:
  web:
  api:
  worker:
  postgres:
```

Add Redis only after an approved architecture change.

Backups:

- daily PostgreSQL backup;
- documented restore command;
- backup rotation;
- periodic restore test.

---

## 23. Architecture Decisions

### ADR-001 — Single user

No tenant-aware design.

### ADR-002 — Modular monolith

One API codebase organized by domain modules.

### ADR-003 — Separate worker

Scraping and analysis run outside the API process.

### ADR-004 — Database-backed coordination

API and worker coordinate through collection-run records.

### ADR-005 — No Redis initially

One worker and database-backed runs are sufficient for the first version.

### ADR-006 — PostgreSQL search first

No separate search engine initially.

### ADR-007 — Deterministic scoring

AI extracts; deterministic logic scores.

### ADR-008 — One source first

Complete one source end-to-end before adding more.

---

## 24. Implementation Order

1. workspace and Docker Compose;
2. PostgreSQL and Prisma;
3. profile;
4. sources;
5. first collector;
6. normalization;
7. deduplication;
8. persistence;
9. analysis;
10. matching;
11. jobs dashboard;
12. save/hide;
13. scheduling and recovery;
14. additional sources;
15. deployment hardening.

---

## 25. Completion Criteria

The architecture is correctly implemented when:

- web, API, worker, and PostgreSQL run together;
- one profile can be created, updated, and reset;
- one source can run manually;
- API creates pending runs and the worker claims them;
- repeated runs do not create duplicates;
- jobs are normalized and stored;
- requirements are analyzed;
- deterministic matches are stored;
- dashboard ranking and filters work;
- saved and hidden states work;
- source failures are isolated;
- critical tests pass;
- the application deploys with Docker Compose.

---

## 26. Final Architecture Summary

```text
Single-user Next.js dashboard
        ↓
NestJS REST API
        ↓
PostgreSQL collection-run coordination

NestJS worker
        ↓
approved job sources
        ↓
normalization
        ↓
deduplication
        ↓
requirement extraction
        ↓
deterministic matching
        ↓
ranked dashboard
```

Do not add architectural complexity without a real requirement or measured limitation.
