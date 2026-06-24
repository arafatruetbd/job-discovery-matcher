# Environment Configuration

**Project:** Job Discovery Matcher  
**Document:** `10-ENVIRONMENT-CONFIG.md`  
**Version:** 1.0  
**Status:** Approved configuration baseline  
**Audience:** AI coding agents, developers, and reviewers  
**Scope:** Local development, test, and personal production deployment

---

## 1. Purpose

This document defines the environment variables and configuration rules for Job Discovery Matcher.

The approved runtime consists of:

```text
web
api
worker
postgres
```

Configuration must remain:

- explicit;
- validated at startup;
- documented;
- safe for local and production use;
- free of committed secrets.

This document does not introduce:

- Kubernetes secrets;
- cloud secret managers;
- service discovery;
- distributed configuration;
- multi-tenant configuration.

---

## 2. Configuration Principles

### 2.1 Environment-based configuration

Runtime configuration shall come from environment variables.

Do not hardcode:

- database credentials;
- AI API keys;
- public URLs;
- scraper limits;
- production ports;
- access credentials.

### 2.2 Fail fast

Each service shall validate its required configuration during startup.

Invalid or missing required values must stop the affected service with a clear error.

### 2.3 Sensible defaults

Defaults may be used only for safe local-development values.

Production-sensitive values must be explicit.

### 2.4 Separate secrets from normal settings

Secrets belong in:

```text
.env
deployment environment
approved secret storage
```

Non-secret source-specific settings may be stored in the database.

### 2.5 No unnecessary environment variables

Do not create a variable for values that:

- are stable application constants;
- belong in versioned scoring configuration;
- belong in database source configuration;
- are not expected to differ by environment.

---

## 3. Supported Environments

Use:

```text
development
test
production
```

### Development

Used for local coding and Docker Compose.

### Test

Used by unit, integration, and E2E tests.

### Production

Used for the deployed personal application.

Do not create separate staging configuration unless a staging environment is actually introduced.

---

## 4. Configuration Precedence

Use this order:

```text
1. Process environment variables
2. Service-specific .env file for local development
3. Safe code defaults
```

Do not override explicit environment variables with `.env` values.

Recommended local files:

```text
.env
.env.test
.env.example
```

Only `.env.example` shall be committed.

---

## 5. Shared Variables

These variables may be used by more than one service.

| Variable    | Required | Default                 | Description                                       |
| ----------- | -------: | ----------------------- | ------------------------------------------------- |
| `NODE_ENV`  |      Yes | —                       | `development`, `test`, or `production`            |
| `APP_NAME`  |       No | `Job Discovery Matcher` | Human-readable application name                   |
| `LOG_LEVEL` |       No | `info`                  | `debug`, `info`, `warn`, or `error`               |
| `TZ`        |       No | `UTC`                   | Runtime timezone; timestamps remain stored in UTC |

### Validation

```text
NODE_ENV ∈ development, test, production
LOG_LEVEL ∈ debug, info, warn, error
```

Use UTC for application and database timestamps.

---

## 6. Web Configuration

Applies to the Next.js web application.

| Variable                                  | Required | Default                 | Description                               |
| ----------------------------------------- | -------: | ----------------------- | ----------------------------------------- |
| `NEXT_PUBLIC_APP_NAME`                    |       No | `Job Discovery Matcher` | Browser-visible product name              |
| `NEXT_PUBLIC_API_BASE_URL`                |      Yes | —                       | Public API base URL                       |
| `NEXT_PUBLIC_DEFAULT_PAGE_SIZE`           |       No | `20`                    | Default jobs page size                    |
| `NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS` |       No | `7000`                  | Poll interval for running collection jobs |

### Development example

```env
NEXT_PUBLIC_APP_NAME=Job Discovery Matcher
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_DEFAULT_PAGE_SIZE=20
NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS=7000
```

### Validation

```text
NEXT_PUBLIC_API_BASE_URL must be a valid HTTP or HTTPS URL
NEXT_PUBLIC_DEFAULT_PAGE_SIZE must be between 1 and 100
NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS must be at least 1000
```

### Security note

Every variable prefixed with `NEXT_PUBLIC_` is exposed to the browser.

Never place secrets in a `NEXT_PUBLIC_` variable.

---

## 7. API Configuration

Applies to the NestJS API.

| Variable             |          Required | Default                 | Description                                |
| -------------------- | ----------------: | ----------------------- | ------------------------------------------ |
| `API_HOST`           |                No | `0.0.0.0`               | API bind address                           |
| `API_PORT`           |                No | `3001`                  | API port                                   |
| `API_PREFIX`         |                No | `/api/v1`               | REST API base path                         |
| `WEB_ORIGIN`         | Yes in production | `http://localhost:3000` | Allowed web origin                         |
| `REQUEST_BODY_LIMIT` |                No | `1mb`                   | Maximum JSON request size                  |
| `TRUST_PROXY`        |                No | `false`                 | Enable when behind a trusted reverse proxy |

### Development example

```env
API_HOST=0.0.0.0
API_PORT=3001
API_PREFIX=/api/v1
WEB_ORIGIN=http://localhost:3000
REQUEST_BODY_LIMIT=1mb
TRUST_PROXY=false
```

### Validation

```text
API_PORT must be between 1 and 65535
API_PREFIX must begin with /
WEB_ORIGIN must be a valid origin
TRUST_PROXY must be true or false
```

### CORS

The API shall allow only the configured `WEB_ORIGIN`.

Do not use:

```text
Access-Control-Allow-Origin: *
```

for internet-accessible production deployment.

---

## 8. Database Configuration

Applies to API, worker, migrations, and integration tests.

| Variable                        | Required | Default | Description                                 |
| ------------------------------- | -------: | ------- | ------------------------------------------- |
| `DATABASE_URL`                  |      Yes | —       | PostgreSQL connection string                |
| `DATABASE_POOL_MIN`             |       No | `1`     | Minimum connection pool size when supported |
| `DATABASE_POOL_MAX`             |       No | `10`    | Maximum connection pool size when supported |
| `DATABASE_STATEMENT_TIMEOUT_MS` |       No | `30000` | Database statement timeout                  |

### Development example

```env
DATABASE_URL=postgresql://jobmatcher:jobmatcher@localhost:5432/jobmatcher
DATABASE_POOL_MIN=1
DATABASE_POOL_MAX=10
DATABASE_STATEMENT_TIMEOUT_MS=30000
```

### Test example

```env
DATABASE_URL=postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test
```

### Validation

```text
DATABASE_URL must use postgresql:// or postgres://
DATABASE_POOL_MIN >= 0
DATABASE_POOL_MAX >= DATABASE_POOL_MIN
DATABASE_STATEMENT_TIMEOUT_MS >= 1000
```

### Rules

- production database credentials must not use development defaults;
- PostgreSQL must not be publicly exposed;
- test execution must never use the production database;
- migrations shall use the same `DATABASE_URL` contract.

---

## 9. Worker Configuration

Applies to the NestJS worker.

| Variable                        | Required | Default | Description                                             |
| ------------------------------- | -------: | ------- | ------------------------------------------------------- |
| `WORKER_ENABLED`                |       No | `true`  | Enables worker processing                               |
| `WORKER_POLL_INTERVAL_MS`       |       No | `3000`  | Delay between pending-run checks                        |
| `WORKER_SOURCE_CONCURRENCY`     |       No | `2`     | Maximum collection runs processed concurrently          |
| `WORKER_JOB_CONCURRENCY`        |       No | `5`     | Maximum jobs processed concurrently within a run        |
| `WORKER_AI_CONCURRENCY`         |       No | `2`     | Maximum simultaneous AI requests                        |
| `WORKER_HEARTBEAT_INTERVAL_MS`  |       No | `10000` | Running-job heartbeat frequency                         |
| `ABANDONED_RUN_TIMEOUT_MINUTES` |       No | `30`    | Threshold for considering a run abandoned               |
| `WORKER_ABANDONED_RUN_AFTER_MS` |       No | derived | Legacy millisecond override for abandoned-run threshold |
| `WORKER_SHUTDOWN_TIMEOUT_MS`    |       No | `30000` | Graceful shutdown timeout                               |

### Development example

```env
WORKER_ENABLED=true
WORKER_POLL_INTERVAL_MS=3000
WORKER_SOURCE_CONCURRENCY=2
WORKER_JOB_CONCURRENCY=5
WORKER_AI_CONCURRENCY=2
WORKER_HEARTBEAT_INTERVAL_MS=10000
ABANDONED_RUN_TIMEOUT_MINUTES=30
WORKER_ABANDONED_RUN_AFTER_MS=
WORKER_SHUTDOWN_TIMEOUT_MS=30000
```

### Validation

```text
all concurrency values >= 1
WORKER_POLL_INTERVAL_MS >= 500
WORKER_HEARTBEAT_INTERVAL_MS >= 1000
resolved abandoned-run timeout > WORKER_HEARTBEAT_INTERVAL_MS
WORKER_SHUTDOWN_TIMEOUT_MS >= 1000
```

### Initial guidance

Keep concurrency conservative.

Increase it only after measuring:

- source rate limits;
- database load;
- AI-provider limits;
- worker stability.

---

## 10. Scheduler Configuration

| Variable                     | Required | Default | Description                         |
| ---------------------------- | -------: | ------- | ----------------------------------- |
| `SCHEDULER_ENABLED`          |       No | `true`  | Enables scheduled source collection |
| `SCHEDULER_SCAN_INTERVAL_MS` |       No | `60000` | Frequency for checking due sources  |
| `DEFAULT_COLLECTION_CRON`    |       No | —       | Optional fallback cron schedule     |
| `COLLECTION_TIMEZONE`        |       No | `UTC`   | Timezone used for cron evaluation   |

### Example

```env
SCHEDULER_ENABLED=true
SCHEDULER_SCAN_INTERVAL_MS=60000
COLLECTION_TIMEZONE=UTC
```

### Rules

- source-specific schedules remain stored in the database;
- `DEFAULT_COLLECTION_CRON` is optional;
- disabled sources must never run automatically;
- no scheduler variable may create overlapping active runs.

---

## 11. Scraper and HTTP Configuration

Applies to collector HTTP clients.

| Variable                      | Required | Default   | Description                                     |
| ----------------------------- | -------: | --------- | ----------------------------------------------- |
| `SCRAPER_USER_AGENT`          |      Yes | —         | Identifies the application responsibly          |
| `SCRAPER_TIMEOUT_MS`          |       No | `30000`   | Per-request timeout                             |
| `SCRAPER_MAX_RETRIES`         |       No | `3`       | Maximum retries for recoverable failures        |
| `SCRAPER_RETRY_BASE_DELAY_MS` |       No | `1000`    | Initial retry delay                             |
| `SCRAPER_MAX_RESPONSE_BYTES`  |       No | `5000000` | Maximum accepted response size                  |
| `SCRAPER_REQUEST_DELAY_MS`    |       No | `250`     | Minimum delay between requests where applicable |
| `SCRAPER_FOLLOW_REDIRECTS`    |       No | `true`    | Follow normal HTTP redirects                    |

### Example

```env
SCRAPER_USER_AGENT=JobDiscoveryMatcher/1.0 (+personal-use)
SCRAPER_TIMEOUT_MS=30000
SCRAPER_MAX_RETRIES=3
SCRAPER_RETRY_BASE_DELAY_MS=1000
SCRAPER_MAX_RESPONSE_BYTES=5000000
SCRAPER_REQUEST_DELAY_MS=250
SCRAPER_FOLLOW_REDIRECTS=true
```

### Validation

```text
SCRAPER_USER_AGENT must not be blank
SCRAPER_TIMEOUT_MS >= 1000
SCRAPER_MAX_RETRIES between 0 and 10
SCRAPER_RETRY_BASE_DELAY_MS >= 0
SCRAPER_MAX_RESPONSE_BYTES >= 1024
SCRAPER_REQUEST_DELAY_MS >= 0
```

### Compliance

Configuration must not be used to:

- bypass access controls;
- evade rate limits;
- rotate identities deceptively;
- bypass CAPTCHAs;
- scrape login-protected data without approval.

Do not add proxy-rotation variables to the initial project.

---

## 12. AI Provider Configuration

AI is optional for unresolved analysis fields.

| Variable                     |              Required | Default          | Description                       |
| ---------------------------- | --------------------: | ---------------- | --------------------------------- |
| `AI_ENABLED`                 |                    No | `false`          | Enables AI-assisted extraction    |
| `AI_PROVIDER`                | Required when enabled | —                | Approved provider identifier      |
| `AI_API_KEY`                 | Required when enabled | —                | Provider API key                  |
| `AI_MODEL`                   | Required when enabled | —                | Model identifier                  |
| `AI_BASE_URL`                |                    No | provider default | Optional custom provider endpoint |
| `AI_TIMEOUT_MS`              |                    No | `45000`          | AI request timeout                |
| `AI_MAX_RETRIES`             |                    No | `2`              | Maximum retries                   |
| `AI_TEMPERATURE`             |                    No | `0`              | Structured extraction temperature |
| `AI_MAX_OUTPUT_TOKENS`       |                    No | `1500`           | Output-token limit                |
| `AI_PROMPT_VERSION`          |                    No | `1.0`            | Current prompt version            |
| `AI_ANALYSIS_SCHEMA_VERSION` |                    No | `1.0`            | Structured output schema version  |

### Example with AI disabled

```env
AI_ENABLED=false
```

### Example with AI enabled

```env
AI_ENABLED=true
AI_PROVIDER=openrouter
AI_API_KEY=
AI_MODEL=
AI_TIMEOUT_MS=45000
AI_MAX_RETRIES=2
AI_TEMPERATURE=0
AI_MAX_OUTPUT_TOKENS=1500
AI_PROMPT_VERSION=1.0
AI_ANALYSIS_SCHEMA_VERSION=1.0
```

### Validation

When `AI_ENABLED=true`:

```text
AI_PROVIDER required
AI_API_KEY required
AI_MODEL required
AI_TIMEOUT_MS >= 1000
AI_MAX_RETRIES between 0 and 5
AI_TEMPERATURE between 0 and 1
AI_MAX_OUTPUT_TOKENS >= 1
```

### Rules

- never expose `AI_API_KEY` to the web application;
- never log the API key;
- structured responses must still be runtime validated;
- AI-disabled mode must continue to support deterministic extraction;
- scoring configuration does not belong in environment variables.

---

## 13. Matching Configuration

Do not store scoring weights, thresholds, or penalties as environment variables.

Use a versioned code or configuration file such as:

```text
packages/shared/src/matching/scoring-config.ts
```

It should contain:

- component weights;
- recommendation thresholds;
- German-language penalties;
- critical incompatibility caps;
- scoring version.

Reason:

- scoring rules require version control;
- tests must use stable configuration;
- match records store the scoring version;
- environment-specific scoring would make results hard to reproduce.

---

## 14. Logging Configuration

| Variable                    | Required | Default                                       | Description                   |
| --------------------------- | -------: | --------------------------------------------- | ----------------------------- |
| `LOG_LEVEL`                 |       No | `info`                                        | Minimum log level             |
| `LOG_FORMAT`                |       No | `json` in production, `pretty` in development | Log output format             |
| `LOG_HTTP_REQUESTS`         |       No | `true`                                        | Enables API request logs      |
| `LOG_COLLECTED_JOB_DETAILS` |       No | `false`                                       | Debug-only job-detail logging |
| `LOG_AI_PAYLOADS`           |       No | `false`                                       | Debug-only AI payload logging |

### Rules

Production should use:

```env
LOG_FORMAT=json
LOG_COLLECTED_JOB_DETAILS=false
LOG_AI_PAYLOADS=false
```

Never log:

- API keys;
- passwords;
- tokens;
- cookies;
- full profile details;
- complete resumes or personal documents;
- secret request headers.

If payload debugging is temporarily enabled locally, sensitive fields must be redacted.

---

## 15. Single-User Access Protection

The project does not include public registration or RBAC.

Choose one protection method for internet deployment.

### Option A — Private network or VPN

No application authentication variables are required.

### Option B — Reverse-proxy basic authentication

Credentials belong in reverse-proxy configuration, not application variables.

### Option C — Simple single-user login

Only use if explicitly implemented later.

Possible variables:

```env
SINGLE_USER_AUTH_ENABLED=true
SINGLE_USER_USERNAME=
SINGLE_USER_PASSWORD_HASH=
SESSION_SECRET=
```

Do not add these variables until the login feature is approved and implemented.

---

## 16. Docker Compose Configuration

Recommended local `.env` values:

```env
NODE_ENV=development

POSTGRES_DB=jobmatcher
POSTGRES_USER=jobmatcher
POSTGRES_PASSWORD=jobmatcher
POSTGRES_PORT=5432

DATABASE_URL=postgresql://jobmatcher:jobmatcher@postgres:5432/jobmatcher

NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
WEB_ORIGIN=http://localhost:3000

API_HOST=0.0.0.0
API_PORT=3001

WORKER_ENABLED=true
SCHEDULER_ENABLED=true

SCRAPER_USER_AGENT=JobDiscoveryMatcher/1.0 (+personal-use)

AI_ENABLED=false
```

### PostgreSQL container variables

| Variable            | Required | Description             |
| ------------------- | -------: | ----------------------- |
| `POSTGRES_DB`       |      Yes | Database name           |
| `POSTGRES_USER`     |      Yes | Database user           |
| `POSTGRES_PASSWORD` |      Yes | Database password       |
| `POSTGRES_PORT`     |       No | Host-exposed local port |

In production, do not use the local example password.

### Service dependencies

Recommended startup relationship:

```text
postgres becomes healthy
→ api starts
→ worker starts
→ web starts or becomes usable
```

Applications must still handle temporary database unavailability during startup.

---

## 17. Test Configuration

Use a separate test database.

Recommended `.env.test`:

```env
NODE_ENV=test

DATABASE_URL=postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test

API_PORT=3101
WEB_ORIGIN=http://localhost:3100

WORKER_ENABLED=true
SCHEDULER_ENABLED=false

SCRAPER_USER_AGENT=JobDiscoveryMatcher-Test/1.0
SCRAPER_TIMEOUT_MS=2000
SCRAPER_MAX_RETRIES=0

AI_ENABLED=false

LOG_LEVEL=error
LOG_FORMAT=pretty
```

Local integration tests can also run without a committed `.env.test`; the root
`pnpm test:integration` command defaults to the same `DATABASE_URL` above. Start
the isolated test database with:

```bash
docker compose -f docker-compose.test.yml up -d postgres-test
```

### Test rules

- scheduled collection is disabled unless specifically tested;
- live job-source calls are forbidden;
- live AI calls are forbidden;
- test fixtures and mocks must provide external responses;
- production `DATABASE_URL` must be rejected by test setup where practical.

---

## 18. Production Configuration

Production must explicitly configure:

```text
NODE_ENV
DATABASE_URL
NEXT_PUBLIC_API_BASE_URL
WEB_ORIGIN
SCRAPER_USER_AGENT
access protection
AI settings when enabled
backup destination or backup command context
```

Recommended production values:

```env
NODE_ENV=production
LOG_LEVEL=info
LOG_FORMAT=json
TRUST_PROXY=true
WORKER_ENABLED=true
SCHEDULER_ENABLED=true
LOG_COLLECTED_JOB_DETAILS=false
LOG_AI_PAYLOADS=false
```

Production deployment must use:

- HTTPS;
- restricted CORS;
- non-default database credentials;
- persistent database storage;
- database backups;
- no public PostgreSQL port;
- access protection.

---

## 19. `.env.example`

The repository should include a non-secret `.env.example`.

```env
# Shared
NODE_ENV=development
APP_NAME=Job Discovery Matcher
LOG_LEVEL=info
LOG_FORMAT=pretty
TZ=UTC

# Web
NEXT_PUBLIC_APP_NAME=Job Discovery Matcher
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
NEXT_PUBLIC_DEFAULT_PAGE_SIZE=20
NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS=7000

# API
API_HOST=0.0.0.0
API_PORT=3001
API_PREFIX=/api/v1
WEB_ORIGIN=http://localhost:3000
REQUEST_BODY_LIMIT=1mb
TRUST_PROXY=false

# PostgreSQL / Docker
POSTGRES_DB=jobmatcher
POSTGRES_USER=jobmatcher
POSTGRES_PASSWORD=change-me
POSTGRES_PORT=5432
DATABASE_URL=postgresql://jobmatcher:change-me@postgres:5432/jobmatcher
DATABASE_POOL_MIN=1
DATABASE_POOL_MAX=10
DATABASE_STATEMENT_TIMEOUT_MS=30000

# Worker
WORKER_ENABLED=true
WORKER_POLL_INTERVAL_MS=3000
WORKER_SOURCE_CONCURRENCY=2
WORKER_JOB_CONCURRENCY=5
WORKER_AI_CONCURRENCY=2
WORKER_HEARTBEAT_INTERVAL_MS=10000
ABANDONED_RUN_TIMEOUT_MINUTES=30
WORKER_ABANDONED_RUN_AFTER_MS=
WORKER_SHUTDOWN_TIMEOUT_MS=30000

# Scheduler
SCHEDULER_ENABLED=true
SCHEDULER_SCAN_INTERVAL_MS=60000
DEFAULT_COLLECTION_CRON=
COLLECTION_TIMEZONE=UTC

# Scraping
SCRAPER_USER_AGENT=JobDiscoveryMatcher/1.0 (+personal-use)
SCRAPER_TIMEOUT_MS=30000
SCRAPER_MAX_RETRIES=3
SCRAPER_RETRY_BASE_DELAY_MS=1000
SCRAPER_MAX_RESPONSE_BYTES=5000000
SCRAPER_REQUEST_DELAY_MS=250
SCRAPER_FOLLOW_REDIRECTS=true

# AI-assisted extraction
AI_ENABLED=false
AI_PROVIDER=
AI_API_KEY=
AI_MODEL=
AI_BASE_URL=
AI_TIMEOUT_MS=45000
AI_MAX_RETRIES=2
AI_TEMPERATURE=0
AI_MAX_OUTPUT_TOKENS=1500
AI_PROMPT_VERSION=1.0
AI_ANALYSIS_SCHEMA_VERSION=1.0

# Logging safety
LOG_HTTP_REQUESTS=true
LOG_COLLECTED_JOB_DETAILS=false
LOG_AI_PAYLOADS=false
```

`.env.example` must never contain working credentials.

---

## 20. Service-Specific Environment Files

The project may use one root `.env` for Docker Compose.

For local non-Docker execution, service-specific files may be used:

```text
apps/web/.env.local
apps/api/.env
apps/worker/.env
```

Avoid duplicating values across several files unless necessary.

Preferred development approach:

```text
one root .env
+
workspace scripts that load it consistently
```

---

## 21. Runtime Validation

Create typed configuration schemas in:

```text
packages/config
```

Recommended schema groups:

```text
sharedConfig
webConfig
apiConfig
workerConfig
databaseConfig
scraperConfig
aiConfig
```

Validation must:

- parse strings into numbers and booleans;
- reject invalid enums;
- enforce conditional AI requirements;
- provide clear startup errors;
- avoid printing secret values.

Example startup failure:

```text
Configuration error:
AI_API_KEY is required when AI_ENABLED=true.
```

Do not continue startup with invalid critical configuration.

---

## 22. Secret Handling

### Never commit

```text
.env
.env.local
.env.production
real database passwords
AI API keys
basic-auth credentials
session secrets
source credentials
```

### Commit

```text
.env.example
configuration schema
documentation
safe defaults
```

### Rotation

If a secret is exposed:

1. revoke or rotate it immediately;
2. remove it from current files;
3. remove it from repository history where necessary;
4. document the incident;
5. do not merely rename the variable.

---

## 23. Configuration Change Rules

When adding or changing an environment variable:

1. update the configuration schema;
2. update `.env.example`;
3. update this document;
4. update Docker Compose if relevant;
5. add or update validation tests;
6. document whether restart is required.

Do not add environment variables silently inside feature code.

---

## 24. Startup and Failure Behaviour

### API

Must stop startup when:

- `DATABASE_URL` is missing or invalid;
- required production CORS configuration is invalid;
- API port is invalid.

### Worker

Must stop startup when:

- database configuration is invalid;
- required scraper configuration is invalid;
- AI is enabled but incomplete.

### Web

Build or startup must fail when:

- `NEXT_PUBLIC_API_BASE_URL` is missing;
- public values fail validation.

### Optional feature failure

If `AI_ENABLED=false`, missing AI provider variables must not fail startup.

---

## 25. Environment Acceptance Criteria

The configuration is accepted when:

- `.env.example` contains every supported variable without secrets;
- each service validates its required variables;
- invalid numeric and enum values fail startup;
- AI variables are conditionally required;
- test configuration uses a separate database;
- production does not use development credentials;
- no secret reaches browser-exposed variables;
- Docker Compose starts with documented local values;
- API and worker use the same database configuration;
- scoring rules are not environment-controlled;
- no unnecessary configuration platform is introduced.

---

## 26. Explicit Non-Goals

Do not add configuration for:

- Redis before approved adoption;
- Kafka or message brokers;
- Kubernetes;
- service discovery;
- multiple tenants;
- notification providers;
- email delivery;
- payment providers;
- browser extensions;
- proxy rotation;
- CAPTCHA bypass;
- application tracking;
- enterprise observability platforms.

---

## 27. Final Configuration Boundary

The approved configuration supports:

```text
Next.js web
NestJS API
NestJS worker
PostgreSQL
approved job-source requests
optional AI-assisted extraction
Docker Compose deployment
```

Keep configuration minimal, validated, and documented.

Do not add an environment variable unless the value genuinely needs to vary between runtime environments.
