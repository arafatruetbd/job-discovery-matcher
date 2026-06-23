# AI Coding Agent Instructions

**Project:** Job Discovery Matcher  
**Document:** `00-AI-AGENT-INSTRUCTIONS.md`  
**Version:** 1.1  
**Scope:** Single-user personal application  
**Status:** Approved working instructions

---

## 1. Purpose

These instructions define how an AI coding agent must build and maintain Job Discovery Matcher.

The application has one responsibility:

```text
collect jobs
→ normalize and deduplicate
→ analyze job requirements
→ compare jobs with one candidate profile
→ rank matches
→ display results in a dashboard
```

The implementation must remain simple, reliable, testable, secure, and suitable for personal production use.

---

## 2. Product Scope

### In scope

- one candidate profile;
- configurable job sources;
- manual and scheduled collection;
- structured API or permitted HTML collection;
- normalization and deduplication;
- German and English requirement detection;
- skill, role, experience, location, and workplace matching;
- deterministic match scoring;
- dashboard, search, filters, sorting, and pagination;
- job details;
- saved and hidden job states;
- collection-run history and retries.

### Out of scope

Do not implement unless explicitly requested:

- multi-user support;
- public registration;
- roles or RBAC;
- admin dashboard;
- notifications or email alerts;
- application tracking;
- browser-extension integration;
- resume tailoring;
- cover-letter generation;
- ATS resume analysis;
- auto-apply;
- billing;
- mobile apps;
- microservices;
- Kubernetes;
- Elasticsearch.

---

## 3. Source-of-Truth Priority

When documents conflict, use this order:

1. latest approved user instruction;
2. `02-SRS.md`;
3. `05-API-CONTRACT.md`;
4. `04-DATABASE-ERD.md`;
5. `03-ARCHITECTURE-DESIGN.md`;
6. `07-ACCEPTANCE-CRITERIA.md`;
7. `06-UX-UI-DESIGN.md`;
8. `01-PRODUCT-OVERVIEW.md`;
9. images and informal examples.

Do not silently resolve meaningful conflicts. Record unresolved items in:

```text
docs/decisions/open-questions.md
```

Images are visual references only. Written requirements are authoritative.

---

## 4. Before Coding

Before substantial work:

1. read the relevant documents;
2. inspect the existing repository;
3. identify affected modules, APIs, database entities, and tests;
4. reuse suitable existing code;
5. write a short implementation plan;
6. state important assumptions;
7. confirm the requested work is in scope.

For large tasks, summarize:

```text
Objective
Relevant requirements
Affected modules
Data/API changes
Implementation steps
Tests
Risks or assumptions
```

Do not generate large amounts of code before understanding the project.

---

## 5. Engineering Rules

### Keep it simple

Prefer:

```text
simple over clever
explicit over magical
small focused modules
working vertical slices
```

Apply KISS and YAGNI.

### Do not overengineer

Do not add:

- microservices;
- event sourcing;
- CQRS;
- service meshes;
- generic plugin systems;
- unnecessary abstractions;
- Redis without a demonstrated need;
- a separate search engine before PostgreSQL is insufficient;
- infrastructure for hypothetical future features.

### Keep changes focused

Do not:

- refactor unrelated code;
- rename unrelated files;
- replace stable libraries without a clear reason;
- add unrequested features;
- change API or database contracts without updating related files.

---

## 6. Approved Architecture

Use:

```text
Next.js web
NestJS API
NestJS background worker
PostgreSQL
Docker Compose
```

The API and worker coordinate through database-backed collection-run records.

```text
API creates PENDING run
→ worker claims the run
→ worker processes it
→ worker updates status
```

Do not add direct API-to-worker process calls.

Redis/BullMQ may be introduced only through an approved architecture decision when durable queues or more complex concurrency become necessary.

Recommended backend modules:

```text
profile
job-sources
jobs          ← includes save and hide endpoints
matching
collector-runs
dashboard
common
```

Recommended worker modules:

```text
scheduler
collectors
normalization
analysis
matching
processing
```

---

## 7. Technology Direction

### Frontend

- Next.js;
- TypeScript;
- TanStack Query for server state;
- React Hook Form for forms;
- accessible reusable components.

### Backend

- NestJS;
- TypeScript;
- REST APIs;
- runtime DTO validation.

### Database

- PostgreSQL;
- Prisma;
- versioned migrations.

### Deployment

- Docker;
- Docker Compose;
- environment-based configuration.

Do not change this stack without an approved reason.

---

## 8. Collector Rules

Every collector must:

- implement the shared collector contract;
- keep source-specific parsing inside its own adapter;
- preserve source identifiers and canonical URLs;
- respect timeouts and rate limits;
- handle missing optional fields safely;
- use bounded retries;
- be idempotent;
- avoid duplicate creation;
- be testable using fixtures.

A collector failure must not stop other sources.

Do not bypass login walls, CAPTCHAs, technical access controls, or explicit source restrictions.

Do not use live third-party sites in automated tests.

---

## 9. Normalization and Deduplication

Normalize where available:

- title;
- company;
- location;
- description;
- employment type;
- workplace type;
- salary;
- publication and expiry dates;
- language requirements;
- canonical URL.

Check duplicates in this order:

1. source plus external job ID;
2. canonical URL;
3. normalized company, title, and location;
4. approved description similarity when necessary.

Repeated runs must be idempotent.

Update existing jobs instead of creating duplicates.

---

## 10. AI and Matching

AI may assist with:

- skill extraction;
- language detection;
- seniority classification;
- employment-type detection;
- concise match explanations.

AI must not directly assign the final match score.

The final score must be deterministic and versioned, based on approved rules for:

- skills;
- language;
- experience;
- target role;
- employment type;
- location and workplace;
- work authorization where relevant.

The approved initial scoring thresholds and component weights are defined in `02-SRS.md` §5.9 (FR-MATCH-005a) and must be implemented in:

```text
packages/shared/src/matching/scoring-config.ts
```

Do not hardcode threshold or weight values outside this file.

AI output must:

- follow a defined JSON schema;
- be validated before storage;
- preserve model and prompt version;
- include confidence where required;
- be rejected or retried when invalid.

Use deterministic parsing before AI.

---

## 11. Database Rules

Every schema change must include:

- Prisma schema update;
- migration;
- relevant constraints and indexes;
- tests.

Prefer database constraints for:

- unique source/external job ID;
- unique canonical URL where applicable;
- required foreign keys;
- valid enum values.

Avoid:

- N+1 queries;
- unbounded reads;
- unnecessary duplicate data;
- premature partitioning.

Use transactions for multi-step operations that must succeed together.

---

## 12. API Rules

Every endpoint must define:

- route;
- request schema;
- response schema;
- validation;
- status codes;
- errors;
- pagination when needed.

Use the standard error shape:

```json
{
  "errorCode": "JOB_NOT_FOUND",
  "message": "Job not found",
  "requestId": "req_123",
  "timestamp": "2026-06-19T10:00:00Z"
}
```

Do not expose stack traces, SQL, secrets, or provider credentials.

When public API behaviour changes, update the API contract, frontend client, and tests.

---

## 13. Security and Privacy

Use proportionate controls for a personal application.

Required:

- secrets in environment variables;
- no committed or logged API keys;
- runtime input validation;
- sanitized scraped HTML;
- restricted CORS;
- HTTPS for internet deployment;
- database backups;
- simple single-user access protection when publicly reachable.

Do not implement public registration or RBAC.

Do not store passport files, residence-permit files, health information, or an exact home address.

---

## 14. Error Handling and Reliability

Handle explicitly:

- source unavailable;
- changed page structure;
- timeout;
- rate limit;
- invalid source response;
- invalid AI output;
- duplicate job;
- partial processing failure;
- database failure.

Retry only safe, recoverable operations.

Retries must be bounded, delayed, and idempotent.

If AI analysis fails, keep the normalized job and mark it as not analyzed or failed.

---

## 15. Frontend Rules

Use these main routes:

```text
/dashboard
/jobs
/jobs/:id
/profile
/sources
/collection-runs
```

Saved and hidden jobs are job-list filters or tabs, not separate applications or workflows.

Each job card should show:

- title;
- company;
- location;
- job type;
- workplace type;
- publication date;
- source;
- match score;
- recommendation;
- German requirement;
- top matched skills;
- main concern;
- original job link.

Do not recalculate match scores in the frontend.

---

## 16. Testing

### Unit tests

Required for:

- normalization;
- duplicate detection;
- language parsing;
- scoring;
- hard filters and penalties;
- AI schema validation.

### Integration tests

Required for:

- collector fixture to normalized job;
- database upsert and deduplication;
- analysis persistence;
- profile plus job to match result;
- main API endpoints.

### E2E

Cover:

```text
update profile
→ run collector
→ normalize and deduplicate
→ analyze
→ match
→ display jobs
→ save one job
→ hide one job
```

Mock external sources and AI providers.

Do not claim tests passed without running them.

---

## 17. Definition of Done

A task is complete only when applicable conditions are met:

- requested behaviour is implemented;
- no unrelated features were added;
- types and validation are complete;
- migrations exist for schema changes;
- API documentation is current;
- error paths are handled;
- required tests pass;
- the production build passes;
- secrets are not exposed;
- relevant documentation is updated;
- incomplete or unverified work is stated honestly.

---

## 18. Prohibited Agent Behaviour

The agent must not:

- invent features;
- create admin or notification modules;
- add application tracking;
- connect this project to another application;
- introduce multi-user architecture;
- add Redis without approved need;
- add microservices or Kubernetes;
- bypass source protections;
- hardcode credentials;
- silently create destructive migrations;
- use live third-party services in automated tests;
- rewrite unrelated modules;
- claim validation succeeded without running it.

---

## 19. Build Order

1. repository and local environment;
2. database schema and migrations;
3. candidate profile;
4. job-source configuration;
5. one stable collector;
6. normalization;
7. deduplication;
8. job persistence;
9. requirement extraction;
10. deterministic matching;
11. dashboard and filters;
12. save and hide actions;
13. scheduling and retries;
14. additional sources one at a time;
15. deployment hardening.

Complete one source end-to-end before adding more.

---

## 20. Final Instruction

Build only Job Discovery Matcher.

```text
collect jobs
→ normalize and deduplicate
→ analyze requirements
→ compare with one profile
→ rank matches
→ display them in a dashboard
```

Choose the smallest correct solution that satisfies the approved requirements.
