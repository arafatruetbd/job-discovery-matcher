# Job Discovery Matcher — Postman Collection

This directory contains the official Postman collection and environment for the **Job Discovery Matcher** REST API.

| File | Description |
|---|---|
| `Job-Discovery-Matcher.postman_collection.json` | Postman v2.1 collection with all approved endpoints |
| `Job-Discovery-Matcher.local.postman_environment.json` | Local development environment variables |

---

## 1. Import the Collection

1. Open **Postman**.
2. Click **Import** (top-left).
3. Drag and drop `Job-Discovery-Matcher.postman_collection.json`, or browse to it.
4. The collection **Job Discovery Matcher** will appear in your sidebar.

---

## 2. Import the Environment

1. In Postman, click **Environments** (left sidebar).
2. Click **Import**.
3. Select `Job-Discovery-Matcher.local.postman_environment.json`.
4. The environment **Job Discovery Matcher — Local** will be imported.
5. Select it from the **environment picker** (top-right dropdown) before sending any requests.

---

## 3. Set `baseUrl`

The environment ships with:

```
baseUrl   = http://localhost:3001
apiPrefix = /api/v1
```

All requests use `{{baseUrl}}{{apiPrefix}}` (e.g. `http://localhost:3001/api/v1/health`).

To point to a different environment, edit the environment values:

| Variable | Local | Production example |
|---|---|---|
| `baseUrl` | `http://localhost:3001` | `https://api.yourdomain.com` |
| `apiPrefix` | `/api/v1` | `/api/v1` |

> **Tip:** The API server must be running (`docker compose up -d`) before sending requests.

---

## 4. Recommended Request Order

Follow this order when testing from scratch to ensure environment variables are populated before they are needed:

| Step | Folder | Request | Purpose |
|---|---|---|---|
| 1 | Health | **GET Health** | Confirm API is reachable and DB is healthy |
| 2 | Profile | **PUT Profile (Create or Update)** | Configure the candidate profile |
| 3 | Profile | **GET Profile** | Verify profile was saved correctly |
| 4 | Job Sources | **POST Job Source (Create)** | Creates a source → captures `sourceId` |
| 5 | Job Sources | **POST Run Source** | Triggers a manual run → captures `runId` |
| 6 | Collection Runs | **GET Collection Run Details** | Poll run status (uses `runId`) |
| 7 | Collection Runs | **GET Collection Runs** | View full run history |
| 8 | Jobs | **GET Jobs (Default)** | List collected jobs → captures `jobId` |
| 9 | Jobs | **GET Job Details** | View full details for captured job |
| 10 | Jobs | **POST Save Job** | Save the job |
| 11 | Jobs | **POST Hide Job** | Hide the job |
| 12 | Dashboard | **GET Dashboard Summary** | View aggregate summary counts |

### Additional filtered job queries

The collection also includes these pre-built filtered requests under the **Jobs** folder:

- **GET Jobs — Strong Matches** — `recommendation=STRONG_MATCH`
- **GET Jobs — Saved** — `saved=true`
- **GET Jobs — Hidden** — `hidden=true`
- **GET Jobs — Not Analyzed** — `analysisStatus=PENDING,FAILED`
- **GET Jobs — Filtered by Type and Language** — `employmentType`, `germanRequirement`, `minScore`

---

## 5. How Variables Are Captured

Environment variables are set automatically by Postman test scripts:

| Variable | Captured by | Source |
|---|---|---|
| `sourceId` | **POST Job Source** | `response.id` on 201 Created |
| `runId` | **POST Run Source** | `response.runId` on 202 Accepted |
| `jobId` | **GET Jobs (Default)** | `response.items[0].id` when list is non-empty |

You can also set them **manually** in the Postman environment editor if you already have known IDs.

> **Example:** If you know a job ID from the database, paste it into the `jobId` variable to test `GET /jobs/:jobId` directly.

### Resetting variables

To reset an auto-captured variable:
1. Open **Environments** → **Job Discovery Matcher — Local**.
2. Clear the value of the variable.
3. Re-run the capturing request.

---

## 6. Request Headers

Every request in this collection includes:

| Header | Value | Notes |
|---|---|---|
| `Accept` | `application/json` | All requests |
| `Content-Type` | `application/json` | Requests with a body |
| `X-Request-ID` | `{{$guid}}` | Auto-generated UUID per request |

The `X-Request-ID` header helps correlate requests in API logs when debugging.

---

## 7. Security — No Real Secrets

> [!IMPORTANT]
> Do **not** store real secrets in the Postman environment.

The environment file committed to this repository contains only safe placeholder values. Specifically:

- Do **not** put database passwords, AI API keys, or credentials in Postman variables.
- Do **not** commit a modified environment file with real credentials.
- For production, use a separate environment file that is **not** tracked by Git.

The Job Discovery Matcher API does not use authentication tokens in requests — access is controlled at the network/proxy level as documented in `docs/10-ENVIRONMENT-CONFIG.md`.

---

## 8. API Reference

Full endpoint documentation: [`docs/05-API-CONTRACT.md`](../05-API-CONTRACT.md)

### Endpoints in this collection

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | API + database health |
| `GET` | `/profile` | Get candidate profile |
| `PUT` | `/profile` | Create or update profile |
| `DELETE` | `/profile` | Reset profile |
| `GET` | `/job-sources` | List job sources |
| `POST` | `/job-sources` | Create job source |
| `PATCH` | `/job-sources/:sourceId` | Update job source |
| `POST` | `/job-sources/:sourceId/run` | Trigger manual collection run |
| `GET` | `/jobs` | List and filter jobs |
| `GET` | `/jobs/:jobId` | Get job details |
| `POST` | `/jobs/:jobId/save` | Save a job |
| `DELETE` | `/jobs/:jobId/save` | Unsave a job |
| `POST` | `/jobs/:jobId/hide` | Hide a job |
| `DELETE` | `/jobs/:jobId/hide` | Unhide a job |
| `GET` | `/collector-runs` | List collection runs |
| `GET` | `/collector-runs/:runId` | Get collection run details |
| `POST` | `/collector-runs/:runId/retry` | Retry a failed/partial run |
| `GET` | `/dashboard/summary` | Dashboard summary counts |

### Endpoints NOT in this collection

The following are intentionally excluded per `docs/05-API-CONTRACT.md`:

- Users, login, or registration
- Admin endpoints
- Notifications
- Applications / cover letters / resumes
- Browser extension sync
- Billing
- Internal worker endpoints
