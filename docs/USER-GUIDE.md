# Job Discovery Matcher User Guide

This guide explains how to run and use Job Discovery Matcher as a single-user personal job discovery app.

The app helps you:

- configure your candidate profile;
- configure job sources;
- collect jobs manually or on a schedule;
- review collection runs and errors;
- browse ranked jobs;
- open original job posts;
- save interesting jobs;
- hide irrelevant jobs.

## 1. What Runs Locally

The local app has four services:

| Service    | Purpose                              | Default URL                    |
| ---------- | ------------------------------------ | ------------------------------ |
| Web        | Browser UI                           | `http://localhost:3000`        |
| API        | Backend REST API                     | `http://localhost:3001/api/v1` |
| Worker     | Background collection and processing | No browser URL                 |
| PostgreSQL | Database                             | `localhost:5432`               |

The API and worker both use PostgreSQL. The API handles user requests. The worker handles long-running background jobs such as collecting postings, normalizing jobs, analyzing requirements, and calculating match scores.

## 2. First-Time Setup

Install dependencies:

```bash
pnpm install
```

Create a local environment file:

```bash
cp .env.example .env
```

Start the Docker services:

```bash
docker compose up -d
```

Apply database migrations:

```bash
pnpm db:migrate
```

Add demo data:

```bash
pnpm db:seed
```

Open the app:

```text
http://localhost:3000
```

The home route redirects to the dashboard.

## 3. Demo Data

`pnpm db:seed` inserts deterministic demo data for local exploration:

- one candidate profile;
- TypeScript, Node.js, PostgreSQL, React, and NestJS skills;
- one Greenhouse source;
- one Lever source;
- three demo jobs;
- completed requirement analyses;
- match scores;
- one saved job;
- one hidden job;
- collection-run history.

The seed is safe to rerun. It updates the same demo records instead of creating duplicate demo records.

Use the seed when:

- you want to explore the UI quickly;
- the dashboard is empty;
- you want sample jobs for testing filters;
- you reset the local database.

## 4. Main Navigation

The app currently has these primary pages:

| Page            | URL                | Purpose                                          |
| --------------- | ------------------ | ------------------------------------------------ |
| Dashboard       | `/dashboard`       | High-level summary and top matches               |
| Jobs            | `/jobs`            | Search, filter, save, hide, and open jobs        |
| Job Details     | `/jobs/:id`        | Full job detail, analysis, and match explanation |
| Profile         | `/profile`         | Configure your matching profile                  |
| Sources         | `/sources`         | Configure job sources and run collection         |
| Collection Runs | `/collection-runs` | Review collection history and failures           |

## 5. Dashboard

Open:

```text
http://localhost:3000/dashboard
```

The dashboard shows:

- active job count;
- jobs collected in the last 24 hours;
- strong matches;
- saved jobs;
- hidden jobs;
- not-analyzed jobs;
- latest collection run;
- top ranked jobs.

Use the dashboard as the quick overview page. From here, go to the Jobs page for deeper filtering and review.

## 6. Profile

Open:

```text
http://localhost:3000/profile
```

The profile controls how jobs are matched and scored.

### Important Profile Fields

| Field               | Meaning                                                           |
| ------------------- | ----------------------------------------------------------------- |
| Display name        | Human-readable name for the profile                               |
| Current location    | Your current city or region                                       |
| Target roles        | Roles you want, such as Backend Developer or Full Stack Developer |
| Employment types    | Full-time, working student, internship, etc.                      |
| Preferred locations | Cities, countries, or remote preferences                          |
| Workplace types     | Remote, hybrid, onsite                                            |
| German level        | Used for German-language compatibility                            |
| English level       | Used for English-language compatibility                           |
| Work authorization  | Whether you are authorized in Germany or require sponsorship      |
| Minimum match score | The score threshold you care about                                |
| Skills              | Skills used for match scoring                                     |

### Skills

Each skill has:

- display name;
- level;
- years of experience;
- priority.

Skill priority matters. Higher-priority skills influence scoring more strongly when matching jobs.

### Saving The Profile

When you save the profile:

1. The API validates the request.
2. The profile is stored in PostgreSQL.
3. If matching-relevant fields changed, `profileVersion` increments.
4. Existing matches can be marked stale.
5. The worker recalculates stale matches asynchronously.

The API does not wait for all recalculations before responding.

If the profile is invalid, the page shows a validation message from the backend. Field-level errors, such as invalid scores or duplicate skills, appear near the relevant field when the API provides details.

### Resetting The Profile

Reset removes the profile and profile skills. Collected jobs remain in the database.

After reset:

- jobs can still be visible;
- match scoring is unavailable until you create a new profile;
- existing profile-linked match data is no longer current.

## 7. Sources

Open:

```text
http://localhost:3000/sources
```

Sources tell the worker where jobs can be collected from.

Supported source types currently include:

- Greenhouse;
- Lever.

### Adding A Greenhouse Source

Use:

```json
{
  "boardToken": "example-company"
}
```

The Greenhouse collector uses the board token to fetch jobs from Greenhouse's public jobs API.

### Adding A Lever Source

Use:

```json
{
  "siteId": "example-company"
}
```

The Lever collector uses the site ID to fetch jobs from Lever's public postings API.

### Source Fields

| Field              | Meaning                                  |
| ------------------ | ---------------------------------------- |
| Name               | Your local source name                   |
| Type               | Greenhouse or Lever                      |
| Base URL           | Source base URL                          |
| Schedule           | Optional cron expression                 |
| Enabled            | Whether the source can run               |
| Configuration JSON | Source-specific non-secret configuration |

Do not put secrets in source configuration.

### Edit A Source

Use **Edit** on a source row to update an existing source.

You can edit:

- name;
- type;
- base URL;
- schedule;
- enabled state;
- configuration JSON.

Saving edits updates the existing source with `PATCH /job-sources/:sourceId`. It does not create a new source and it does not delete historical jobs or collection runs.

If the edited source name duplicates another source, or if the configuration is invalid, the page shows the backend error message.

### Run Now

Click **Run Now** to queue a manual collection run.

What happens:

1. The web app calls the API.
2. The API creates a `PENDING` collector run.
3. The worker claims the run.
4. The worker collects and processes jobs.
5. The run becomes `COMPLETED`, `PARTIAL`, or `FAILED`.

The API does not scrape jobs directly.

### Disable A Source

Disable a source when you want to keep its history but stop future collection.

Disabled sources:

- remain visible;
- keep historical runs;
- keep job references;
- cannot be manually run;
- should not be selected by the scheduler.

The source can be enabled again later. Enable and disable use the same source update flow as editing, but only change the `enabled` field.

## 8. Collection Runs

Open:

```text
http://localhost:3000/collection-runs
```

This page shows background collection history.

The list refreshes automatically while any visible run is `PENDING` or `RUNNING`. Polling stops when all visible runs are terminal: `COMPLETED`, `PARTIAL`, `FAILED`, or `CANCELLED`.

### Run Statuses

| Status      | Meaning                                    |
| ----------- | ------------------------------------------ |
| `PENDING`   | Created by API, waiting for worker         |
| `RUNNING`   | Claimed by worker and currently processing |
| `COMPLETED` | All expected work completed                |
| `PARTIAL`   | Some jobs succeeded and some failed        |
| `FAILED`    | Source or run failed                       |
| `CANCELLED` | Run was cancelled or marked inactive       |

### Run Statistics

Each run can show:

- jobs discovered;
- jobs created;
- jobs updated;
- duplicates detected;
- jobs skipped;
- analysis failures.

### Errors

Run errors include:

- stage;
- error code;
- message;
- external job ID when available;
- source URL when available;
- whether the error is retryable.

Backend errors from retry or run actions are shown as readable messages. Common examples include:

| Error code                     | Meaning                                      |
| ------------------------------ | -------------------------------------------- |
| `ACTIVE_COLLECTION_RUN_EXISTS` | The source already has a pending/running run |
| `SOURCE_DISABLED`              | The source is disabled                       |
| `RUN_NOT_RETRYABLE`            | The selected run cannot be retried           |

### Retry

Failed or partial runs can be retried when the source is enabled and no active run exists for the same source.

Retry creates a new `PENDING` run. It does not rewrite the original failed run.

The **Retry Run** button appears only for `FAILED` or `PARTIAL` runs. It is hidden for `PENDING`, `RUNNING`, `COMPLETED`, and `CANCELLED` runs.

When you open run details, the modal refreshes while that selected run is `PENDING` or `RUNNING`. It stops refreshing after the run reaches a terminal status.

## 9. Jobs

Open:

```text
http://localhost:3000/jobs
```

The Jobs page is the main review workspace.

### Tabs

| Tab            | Meaning                                  |
| -------------- | ---------------------------------------- |
| All            | Active, non-hidden jobs                  |
| Strong Matches | Jobs with strong match recommendations   |
| Saved          | Jobs you saved                           |
| Hidden         | Jobs you hid                             |
| Not Analyzed   | Jobs without completed analysis or match |

### Search

Search can match:

- job title;
- company;
- skill;
- location.

### Filters

You can filter by:

- minimum score;
- maximum score;
- recommendation;
- employment type;
- workplace type;
- German requirement;
- location;
- publication date range.

### Sorting

Available sorting includes:

- best match;
- newest published;
- newest collected;
- language compatibility;
- company name;
- title.

### Job Cards

Each job card can show:

- title;
- company;
- location;
- employment type;
- workplace type;
- source;
- publication or collection date;
- match score;
- recommendation;
- German requirement;
- matched skills;
- main concern.

### Save

Use **Save** for jobs you want to revisit.

Saved jobs:

- remain in normal results;
- appear under the Saved tab;
- can also be hidden.

Save does not create application-tracking data.

If the job no longer exists or the API rejects the action, the page shows a readable backend error message.

### Hide

Use **Hide** for jobs you do not want in default results.

Hidden jobs:

- disappear from default All results;
- appear under the Hidden tab;
- can be restored with Unhide.

Hidden jobs are not deleted.

If the job no longer exists or the API rejects the action, the page shows a readable backend error message.

### Open Original

Use **Open Original** to open the source job posting in a new browser tab.

## 10. Job Details

Open a job card with **View Details**.

The detail page shows:

- normalized title;
- company;
- salary when available;
- location;
- description;
- source references;
- analysis fields;
- match scores;
- matched skills;
- missing skills;
- strengths;
- concerns;
- penalties.

Use this page when you want to understand why a job scored the way it did.

## 11. Match Scores

Scores are deterministic and stored in the database.

The scoring system considers:

- skills;
- language compatibility;
- experience;
- role fit;
- employment type;
- location and workplace;
- work authorization.

Recommendations are based on score thresholds:

| Recommendation  | Meaning                         |
| --------------- | ------------------------------- |
| `STRONG_MATCH`  | Very relevant                   |
| `GOOD_MATCH`    | Worth reviewing                 |
| `PARTIAL_MATCH` | Has useful overlap but concerns |
| `LOW_MATCH`     | Probably not a fit              |

Important: AI does not directly assign final scores. The app uses deterministic scoring rules.

## 12. German Requirement Handling

German-language compatibility is explicit.

Examples:

- If a job says German is optional, there should be no major penalty.
- If a job requires German C1 and your profile is below that, the match should show a visible concern.
- A critical German mismatch can cap the recommendation even when technical skills overlap.

This is useful for filtering jobs in Germany where language requirements are often decisive.

## 13. Worker Process

The worker runs in the background.

It does not expose a browser page.

It performs:

- source scheduling;
- pending-run polling;
- run claiming;
- job collection;
- normalization;
- deduplication;
- requirement analysis;
- match scoring;
- abandoned-run recovery.

The worker and API coordinate through the database. There is no direct API-to-worker HTTP call.

## 14. Health Check

Check API and database health:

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

If PostgreSQL is unavailable, the endpoint returns HTTP 503 with:

```json
{
  "status": "unhealthy",
  "database": "unavailable"
}
```

## 15. API Error Messages

Most frontend actions use the shared API client. When the backend returns an error, the UI keeps the standard API fields:

- `errorCode`;
- `message`;
- `requestId`;
- `timestamp`;
- `details`.

The visible message usually combines the backend message with any field-level details. This is most useful for:

- invalid profile saves;
- duplicate source names;
- invalid source configuration;
- disabled-source run attempts;
- active-run conflicts;
- retry conflicts;
- missing jobs.

If you need to debug a failed action, use the visible message first, then check the browser network response or API logs for the same `requestId`.

## 16. Useful Commands

### Start Services

```bash
docker compose up -d
```

### Stop Services

```bash
docker compose down
```

### Apply Migrations

```bash
pnpm db:migrate
```

### Create A New Migration

```bash
pnpm db:migrate:dev --name <description>
```

Use this only after changing `packages/database/prisma/schema.prisma`.

### Generate Prisma Client

```bash
pnpm db:generate
```

### Seed Demo Data

```bash
pnpm db:seed
```

### Run Tests

```bash
pnpm test
```

### Run Lint And Type Checks

```bash
pnpm lint
pnpm typecheck
```

### Build Everything

```bash
pnpm build
```

## 17. Backup And Restore

Create a database backup:

```bash
./scripts/backup-db.sh
```

Backups are written to:

```text
./backups
```

Restore from a backup:

```bash
docker compose exec -T postgres psql -U jobmatcher jobmatcher < ./backups/backup_jobmatcher_<timestamp>.sql
```

Be careful: restoring into the active database can overwrite current data.

## 18. Common Problems

### The Dashboard Is Empty

Run:

```bash
pnpm db:seed
```

Then refresh `/dashboard`.

### Health Is Unhealthy

Check that PostgreSQL is running:

```bash
docker compose ps
```

Then apply migrations:

```bash
pnpm db:migrate
```

### Port Is Already In Use

If `3000` or `5432` is occupied, override ports in PowerShell:

```powershell
$env:WEB_PORT = "3002"
$env:POSTGRES_PORT = "5434"
docker compose up -d
```

Then use:

```text
http://localhost:3002
```

### Source Run Stays Pending

Check that the worker container is running:

```bash
docker compose ps
```

If the worker is stopped, start the stack again:

```bash
docker compose up -d
```

### Source Run Fails

Open `/collection-runs`, select the failed run, and inspect:

- error stage;
- error code;
- message;
- source URL;
- retryable flag.

If it is retryable, use **Retry Run**.

If **Retry Run** is disabled or missing:

- confirm the run status is `FAILED` or `PARTIAL`;
- confirm the source is enabled;
- confirm no other run for the same source is `PENDING` or `RUNNING`.

If retry still fails, read the error banner. It should explain whether the source is disabled, an active run exists, or the run is not retryable.

### Jobs Are Duplicated

The app deduplicates by:

1. source and external job ID;
2. source and canonical URL;
3. normalized company, title, and location.

If duplicates still appear, check whether the source changed external IDs, URLs, company names, or locations.

## 19. Recommended Daily Workflow

1. Open `/dashboard`.
2. Check latest collection status.
3. Open `/sources`.
4. Run a source manually if needed.
5. Open `/collection-runs` to verify completion.
6. Open `/jobs`.
7. Review Strong Matches first.
8. Save interesting jobs.
9. Hide irrelevant jobs.
10. Open job details for promising roles.
11. Update your profile when your preferences or skills change.

## 20. Current Scope Boundaries

This app is intentionally single-user.

It does not include:

- public registration;
- multiple users;
- admin dashboard;
- notifications;
- application tracking;
- auto-apply;
- resume tailoring;
- cover-letter generation;
- billing.

Saved and hidden states are for personal review only. They are not application statuses.

## 21. Quick Start Summary

For a fresh local run:

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:migrate
pnpm db:seed
```

Then open:

```text
http://localhost:3000/dashboard
```
