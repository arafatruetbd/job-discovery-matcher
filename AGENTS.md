# AGENTS.md — Job Discovery Matcher

> This file is the primary onboarding document for AI coding agents (ChatGPT Codex and others).
> Read it fully before writing any code.

---

## What This Project Does

Job Discovery Matcher is a **single-user personal web application** that:

1. Collects job postings from configured sources (APIs, career pages)
2. Normalizes and deduplicates them into a canonical database
3. Extracts structured requirements (skills, language, seniority)
4. Compares each job against one candidate profile
5. Calculates a deterministic match score
6. Displays ranked results in a dashboard

The user is a software professional in Germany looking for Backend / Full-Stack / Working Student roles who wants to skip manually reviewing irrelevant jobs.

---

## Document Authority

All detailed specifications live in `docs/`. **Read the relevant doc before touching related code.**

| Priority | Document                                                           | Covers                                |
| -------: | ------------------------------------------------------------------ | ------------------------------------- |
|        1 | User instruction (latest)                                          | Overrides everything                  |
|        2 | [`docs/02-SRS.md`](docs/02-SRS.md)                                 | Functional requirements (FRs, BRs)    |
|        3 | [`docs/05-API-CONTRACT.md`](docs/05-API-CONTRACT.md)               | REST API shapes and error codes       |
|        4 | [`docs/04-DATABASE-ERD.md`](docs/04-DATABASE-ERD.md)               | Database schema and constraints       |
|        5 | [`docs/03-ARCHITECTURE-DESIGN.md`](docs/03-ARCHITECTURE-DESIGN.md) | System architecture and module design |
|        6 | [`docs/07-ACCEPTANCE-CRITERIA.md`](docs/07-ACCEPTANCE-CRITERIA.md) | Testable acceptance conditions        |
|        7 | [`docs/06-UX-UI-DESIGN.md`](docs/06-UX-UI-DESIGN.md)               | UI layout and interaction rules       |
|        8 | [`docs/01-PRODUCT-OVERVIEW.md`](docs/01-PRODUCT-OVERVIEW.md)       | Product vision                        |

Supporting documents:

- [`docs/08-IMPLEMENTATION-ROADMAP.md`](docs/08-IMPLEMENTATION-ROADMAP.md) — 12-phase delivery sequence
- [`docs/09-TEST-STRATEGY.md`](docs/09-TEST-STRATEGY.md) — Testing tools, levels, coverage guidance
- [`docs/10-ENVIRONMENT-CONFIG.md`](docs/10-ENVIRONMENT-CONFIG.md) — All environment variables

When documents conflict, follow the priority order above. Record unresolved conflicts in `docs/decisions/open-questions.md`.

---

## Approved Tech Stack

Do not change this stack without an explicit user instruction.

| Layer             | Technology                                              |
| ----------------- | ------------------------------------------------------- |
| Frontend          | Next.js · TypeScript · TanStack Query · React Hook Form |
| Backend API       | NestJS · TypeScript · REST                              |
| Background worker | NestJS · TypeScript                                     |
| Database          | PostgreSQL · Prisma ORM                                 |
| Deployment        | Docker · Docker Compose                                 |

---

## Repository Structure

```
job-discovery-matcher/
├── apps/
│   ├── web/                  # Next.js frontend
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   └── lib/
│   ├── api/                  # NestJS REST API
│   │   └── src/
│   │       ├── profile/
│   │       ├── job-sources/
│   │       ├── jobs/         ← save and hide endpoints live here
│   │       ├── matching/
│   │       ├── collector-runs/
│   │       ├── dashboard/
│   │       └── common/
│   └── worker/               # NestJS background worker
│       └── src/
│           ├── scheduler/
│           ├── collectors/
│           ├── normalization/
│           ├── analysis/
│           ├── matching/
│           └── processing/
├── packages/
│   ├── database/             # Prisma schema + migrations
│   ├── shared/               # Shared DTOs, enums, scoring config
│   │   └── src/
│   │       └── matching/
│   │           └── scoring-config.ts   ← thresholds and weights live here
│   └── config/               # Environment validation
├── fixtures/
│   ├── collectors/           # Per-source response fixtures for tests
│   └── ai/                   # Recorded AI response fixtures for tests
├── docs/                     # All specifications (read before coding)
├── docker-compose.yml
├── pnpm-workspace.yaml
└── package.json
```

**Placement rules:**

- Source-specific parsing → `apps/worker/src/collectors/<source>/`
- Shared DTOs and enums → `packages/shared/`
- Prisma schema → `packages/database/`
- Scoring constants → `packages/shared/src/matching/scoring-config.ts`
- Business logic does not belong in controllers or React components

---

## Local Setup

### Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9
- Docker + Docker Compose

### First run

```bash
cp .env.example .env
# Fill in DATABASE_URL and any other required values
docker compose up -d
pnpm install
pnpm db:migrate        # runs Prisma migrations
pnpm dev               # starts web, api, worker in watch mode
```

### Docker Compose only

```bash
docker compose up --build
```

Services start in this order: `postgres` → `api` → `worker` → `web`.

### Health check

```
GET http://localhost:3001/api/v1/health
```

Returns `{ "status": "healthy" }` when the API and database are reachable.

---

## Environment Variables

The `.env.example` file at the project root contains every variable with safe defaults.

**Required for local dev:**

```env
NODE_ENV=development
DATABASE_URL=postgresql://jobmatcher:jobmatcher@localhost:5432/jobmatcher
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
WEB_ORIGIN=http://localhost:3000
SCRAPER_USER_AGENT=JobDiscoveryMatcher/1.0 (+personal-use)
AI_ENABLED=false
```

Full variable reference: [`docs/10-ENVIRONMENT-CONFIG.md`](docs/10-ENVIRONMENT-CONFIG.md)

**Security rules:**

- Never commit `.env` (only `.env.example`)
- Never log `AI_API_KEY` or any credential
- Never put secrets in `NEXT_PUBLIC_*` variables

---

## Running Tests

```bash
# Unit tests (no DB required)
pnpm test:unit

# Database + API integration tests (requires test DB on port 5433)
pnpm test:integration

# End-to-end tests (requires full Docker Compose stack)
pnpm test:e2e

# All unit and component tests
pnpm test

# Coverage report
pnpm test:coverage

# Full CI gate (run before opening a PR)
pnpm test:ci
```

**Test rules:**

- Never use live job websites or live AI providers in automated tests
- Use fixtures from `fixtures/collectors/<source>/` for collector tests
- Use recorded mock responses from `fixtures/ai/` for AI adapter tests
- Integration tests must use the test database (`DATABASE_URL` pointing to port 5433), never the dev database
- Use one consistent DB isolation strategy per suite (transaction rollback, table cleanup, or fresh schema)

---

## Database

Prisma schema lives in `packages/database/prisma/schema.prisma`.

```bash
# Apply all migrations
pnpm db:migrate

# Generate Prisma client after schema changes
pnpm db:generate

# Create a new migration
pnpm db:migrate:dev --name <description>

# Seed development data
pnpm db:seed
```

**Rules:**

- Every schema change requires a Prisma migration — do not use `prisma db push` in production
- Never silently drop columns or delete production data
- Partial indexes (e.g. active-run uniqueness) must be written as raw SQL in migration files
- All scores are stored as `SMALLINT` (0–100); use `NUMERIC(4,1)` for experience values

---

## API Conventions

Base path: `/api/v1`

- All field names are `camelCase` in JSON
- All IDs are UUIDs
- All timestamps are ISO 8601 UTC strings
- Use `null` for missing values — not empty strings
- Use `UNKNOWN` or `NOT_MENTIONED` enum values instead of guessing
- All errors use the standard shape:

```json
{
  "errorCode": "JOB_NOT_FOUND",
  "message": "Job not found",
  "requestId": "req_123",
  "timestamp": "2026-06-19T10:00:00Z"
}
```

- Do not expose stack traces, SQL, credentials, or API keys in error responses
- When a public API response shape changes, update `docs/05-API-CONTRACT.md` and the related tests

Full API reference: [`docs/05-API-CONTRACT.md`](docs/05-API-CONTRACT.md)

---

## Matching and Scoring

Scoring is **deterministic** — AI may assist with extraction, but AI must never directly assign the final score.

All thresholds and weights live in `packages/shared/src/matching/scoring-config.ts`.

Initial thresholds (from `docs/02-SRS.md` §FR-MATCH-005a):

| Recommendation  | Minimum overall score |
| --------------- | --------------------: |
| `STRONG_MATCH`  |                    85 |
| `GOOD_MATCH`    |                    70 |
| `PARTIAL_MATCH` |                    50 |
| `LOW_MATCH`     |                  < 50 |

Initial component weights:

| Component            | Weight |
| -------------------- | -----: |
| Skills               |    35% |
| Language             |    25% |
| Role                 |    15% |
| Employment type      |    10% |
| Experience           |    10% |
| Location / workplace |     5% |

A critical incompatibility (e.g. German C1 required vs. profile A1) may cap the recommendation below the score threshold regardless of the overall score.

**Rules:**

- Do not distribute scoring constants across modules
- Every match record stores `scoringVersion`, `profileVersion`, and `analysisVersion`
- When any of those versions change, set `isStale = true` on affected matches
- The worker recalculates stale matches asynchronously — the API never waits for them

---

## Collector Rules

Every collector must:

- Implement the `JobCollector` interface (defined in `docs/03-ARCHITECTURE-DESIGN.md` §9)
- Accept a `CollectorContext` argument (collectorRunId, sourceId, logger, timeouts, AbortSignal)
- Return only the `RawJob[]` contract — keep source-specific parsing inside the collector
- Handle missing optional fields gracefully — do not reject a job for a missing salary
- Respect timeouts and configured rate limits
- Use bounded retries with exponential backoff for recoverable failures
- Be testable with static fixtures — never call live sources in automated tests

**A collector failure must not stop other sources.**

Do not bypass login walls, CAPTCHAs, or explicit source restrictions.

---

## Worker Coordination

The API and worker communicate **only through the database** — no direct process calls.

```
API: POST /job-sources/:id/run
  → inserts collector_runs row with status PENDING

Worker: polls for PENDING runs using SELECT ... FOR UPDATE SKIP LOCKED
  → claims run → sets status RUNNING
  → processes source
  → updates status to COMPLETED / PARTIAL / FAILED
```

Do not add `/internal/worker/*` endpoints or call the worker process directly from the API.

---

## Deduplication Order

When a raw job arrives, check for an existing canonical job in this order:

1. Same `source_id` + `external_job_id` (strongest signal)
2. Same `source_id` + `canonical_url`
3. Same normalized `company` + `title` + `location`
4. Description similarity — **optional, not required for initial release**

Repeated collection of an unchanged job must update the existing record, not create a duplicate.

---

## Analysis Status vs. Display State

There is an important distinction:

| Concept                        | Where             | Values                                                         |
| ------------------------------ | ----------------- | -------------------------------------------------------------- |
| `job_analyses.status` (stored) | Database          | `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`, `NOT_REQUIRED` |
| `NOT_ANALYZED` (display)       | API response / UI | Derived — shown when no completed analysis exists              |

The API derives `NOT_ANALYZED` when:

- no `job_analyses` row exists for the job, **or**
- `status = PENDING`, **or**
- `status = FAILED`

Do not store `NOT_ANALYZED` in the database.

---

## Scope Boundaries

### ✅ In scope

- One candidate profile
- Configurable job sources (API and permitted HTML)
- Manual and scheduled collection
- Normalization, deduplication, analysis, matching
- Dashboard, job list, job details, filters, sorting, pagination
- Save and hide job states
- Collection-run history and retries

### ❌ Never implement without explicit user approval

- Multi-user support or public registration
- Admin dashboard or RBAC
- Notifications or email alerts
- Application tracking (`Applied`, `Interview`, `Rejected`)
- Resume tailoring or cover-letter generation
- Browser-extension integration
- Auto-apply
- Billing or subscriptions
- Redis / BullMQ (unless a specific concurrency problem is demonstrated)
- Microservices or Kubernetes
- Elasticsearch (use PostgreSQL full-text search first)
- Event sourcing or CQRS

---

## Prohibited Actions

Do not:

- Invent features not in the approved scope
- Change API or database contracts without updating `docs/05-API-CONTRACT.md` or `docs/04-DATABASE-ERD.md`
- Add a second collector before the first one works end-to-end
- Refactor unrelated code in the same PR
- Hardcode scoring constants outside `scoring-config.ts`
- Use `prisma db push` as the production migration path
- Silently create destructive migrations (dropping columns, deleting data)
- Call live third-party APIs or AI providers in automated tests
- Log credentials, API keys, or tokens
- Return stack traces, SQL errors, or credentials in API responses
- Claim tests passed without actually running them

---

## Build Order (Follow the Roadmap)

Full 12-phase plan: [`docs/08-IMPLEMENTATION-ROADMAP.md`](docs/08-IMPLEMENTATION-ROADMAP.md)

High-level sequence:

```
Phase 0  → repository setup + Docker Compose + health endpoint
Phase 1  → database schema and migrations (04-DATABASE-ERD.md)
Phase 2  → candidate profile API + frontend form
Phase 3  → job sources API + worker run coordination
Phase 4  → first collector (Greenhouse preferred)
Phase 5  → normalization + deduplication + job persistence
Phase 6  → requirement analysis (deterministic first, AI optional)
Phase 7  → deterministic matching + scoring-config.ts
Phase 8  → dashboard + jobs list + filters + save/hide
Phase 9  → scheduling + abandoned-run recovery
Phase 10 → additional sources (one at a time)
Phase 11 → production hardening
```

**Complete Phase N exit criteria before starting Phase N+1.**

---

## Definition of Done

A task is complete only when **all** of the following apply:

- [ ] The requested behaviour is implemented
- [ ] No unrelated features were added
- [ ] TypeScript types and DTO validation are complete
- [ ] A Prisma migration exists for any schema change
- [ ] `docs/05-API-CONTRACT.md` is updated for any public API change
- [ ] Error paths are handled and tested
- [ ] Required tests pass (run them; do not claim otherwise)
- [ ] The production build passes (`pnpm build`)
- [ ] No secrets are exposed
- [ ] Relevant documentation is updated

---

## Key Design Decisions

| Decision                           | Choice                                    | Reason                                                        |
| ---------------------------------- | ----------------------------------------- | ------------------------------------------------------------- |
| Single user                        | No auth module                            | Simplicity; scope is personal use                             |
| DB-backed coordination             | No Redis initially                        | Sufficient for one worker; no operational overhead            |
| Deterministic scoring              | AI assists extraction only                | Reproducible, explainable, auditable results                  |
| One source first                   | No second collector until first is stable | Validates the full pipeline before scaling                    |
| `NOT_ANALYZED` as display state    | Not stored in DB                          | Reduces enum complexity; derived from missing/failed analysis |
| `saved_at` / `hidden_at` on `jobs` | No separate table                         | Single-user scope makes a join table unnecessary              |
| Source deletion restricted         | No DELETE endpoint                        | Historical job/run references remain useful                   |

---

## Common Questions

**Q: Where do scoring weights and thresholds live?**  
A: `packages/shared/src/matching/scoring-config.ts` — nowhere else.

**Q: Where do save and hide endpoints live?**  
A: Under the `jobs` module (`POST /jobs/:id/save`, `DELETE /jobs/:id/save`, etc.) — there is no `saved-jobs` module.

**Q: When does `profileVersion` increment?**  
A: When any matching-relevant field changes: `targetRoles`, `preferredEmploymentTypes`, `preferredLocations`, `preferredWorkplaceTypes`, `totalYearsExperience`, `germanLevel`, `englishLevel`, `workAuthorization`, `minimumMatchScore`, `germanFilterPreference`, or any skill (added, removed, or changed). `displayName` and `currentLocation` do not trigger an increment.

**Q: How is `mainConcern` calculated?**  
A: It is the first entry in `job_matches.concerns[]`. If `concerns` is empty, `mainConcern` is `null`. The API computes and returns this — the frontend must not derive it.

**Q: Can I delete a job source?**  
A: No `DELETE /job-sources/:id` endpoint exists. Disable the source with `PATCH` instead. Physical deletion requires an explicit database migration with user approval.

**Q: How do I handle description similarity deduplication (step 4)?**  
A: Skip it in the initial release. Steps 1–3 (source+ID, canonical URL, company+title+location) are required. Step 4 is optional and deferred.

**Q: What work authorization values are valid?**  
A: `AUTHORIZED_GERMANY`, `STUDENT_RESIDENCE`, `REQUIRES_SPONSORSHIP`, `NOT_SPECIFIED`.

---

_For the full specification, read the `docs/` folder. When in doubt, re-read `docs/02-SRS.md` and `docs/05-API-CONTRACT.md`._
