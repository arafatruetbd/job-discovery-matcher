# Job Discovery Matcher

Single-user personal job discovery and matching application.

This repository is a personal production deployment target for the Job Discovery Matcher web app, NestJS API, background worker, and PostgreSQL database.

For a detailed walkthrough of the app screens and daily workflow, see
[`docs/USER-GUIDE.md`](docs/USER-GUIDE.md).

## Prerequisites

- Node.js 20 or newer
- pnpm 9 or newer
- Docker and Docker Compose

## Setup

```bash
pnpm install
cp .env.example .env
docker compose up -d
```

The main local services are:

- Web: http://localhost:3000
- API health: http://localhost:3001/api/v1/health
- PostgreSQL: localhost:5432

## Development Commands

```bash
pnpm dev
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

## Database Commands

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:migrate:dev --name <description>
pnpm db:seed
```

`pnpm db:seed` inserts deterministic local demo data: one candidate profile, demo
Greenhouse and Lever sources, sample jobs, analyses, matches, and collection-run
history. It is safe to rerun; the same demo records are updated instead of
duplicated.

## Test Commands

```bash
pnpm test
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm test:coverage
pnpm test:ci
```

`pnpm test` and `pnpm test:unit` run the database-free unit/component suites.
They do not require Docker or PostgreSQL.

`pnpm test:integration` runs the database-backed suites. It refuses to use a
non-local database, requires the database user and name to include `test`, loads
`.env.test` when present, and otherwise defaults to:

```env
DATABASE_URL=postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test
```

Start the isolated test PostgreSQL service before integration tests:

```bash
docker compose -f docker-compose.test.yml up -d postgres-test
pnpm test:integration
```

The integration runner applies database migrations before running the database
and API suites. To reset the local test database volume:

```bash
docker compose -f docker-compose.test.yml down -v
```

`pnpm test:e2e` is a smoke test for a running Docker Compose stack. It checks the
API health and primary web pages. Override the default local URLs when needed:

```bash
E2E_API_BASE_URL=http://localhost:3001/api/v1 E2E_WEB_BASE_URL=http://localhost:3002 pnpm test:e2e
```

## Production Docker Compose

Create a production `.env` from `.env.example`, set non-default database credentials, set `WEB_ORIGIN` and `NEXT_PUBLIC_API_BASE_URL` to the deployed HTTPS origins, then start the production overlay:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build
```

The production overlay sets `NODE_ENV=production`, JSON logging, and `restart: unless-stopped` for PostgreSQL, API, worker, and web.

## Database Backups and Restore

### Backup

To create a PostgreSQL database backup, execute the backup script:

```bash
./scripts/backup-db.sh
```

This runs `pg_dump` either inside the Docker container, if Compose is running, or directly against the configured database host. It saves a timestamped `.sql` file in `./backups` and removes files older than `KEEP_DAYS`, which defaults to 7.

For a daily local cron job:

```cron
15 2 * * * cd /path/to/job-discovery-matcher && ./scripts/backup-db.sh >> ./backups/backup.log 2>&1
```

### Restore

To restore the database from a backup file, run:

```bash
docker compose exec -T postgres psql -U jobmatcher jobmatcher < ./backups/backup_jobmatcher_<timestamp>.sql
```

If you are running the database directly, use standard `psql`:

```bash
psql -h localhost -p 5432 -U jobmatcher -d jobmatcher < ./backups/backup_jobmatcher_<timestamp>.sql
```

## Health Endpoint

```bash
curl http://localhost:3001/api/v1/health
```

Healthy response:

```json
{
  "status": "healthy",
  "database": "healthy"
}
```

If the database cannot be reached, the endpoint returns HTTP 503:

```json
{
  "status": "unhealthy",
  "database": "unavailable"
}
```
