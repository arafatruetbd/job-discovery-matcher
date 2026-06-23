# API Contract

**Project:** Job Discovery Matcher  
**Document:** `05-API-CONTRACT.md`  
**Version:** 1.0  
**Status:** Approved API baseline  
**Audience:** AI coding agents, frontend developers, backend developers, and reviewers  
**Protocol:** REST over HTTPS  
**Data format:** JSON  
**Base path:** `/api/v1`

---

## 1. Purpose

This document defines the public HTTP API for Job Discovery Matcher.

The API supports only the approved single-user scope:

- candidate profile;
- job-source configuration;
- manual collection requests;
- job search and details;
- saved and hidden states;
- collection-run history;
- dashboard summary;
- health checks.

This contract does not define:

- public registration;
- multi-user authentication;
- admin APIs;
- notifications;
- application tracking;
- browser-extension integration;
- worker control endpoints.

The API creates database-backed collection-run records. The worker claims and processes those records directly from PostgreSQL.

---

## 2. API Conventions

### 2.1 URLs

```text
Development: http://localhost:3001/api/v1
Production:  https://<host>/api/v1
```

### 2.2 JSON naming

Use `camelCase` for all request and response fields.

### 2.3 Identifiers

Resource identifiers are UUID strings.

Example:

```json
"8c52cb13-f1d5-493c-bd9a-826dfa64ffda"
```

### 2.4 Dates and times

Use ISO 8601 UTC strings.

Example:

```json
"2026-06-19T10:30:00.000Z"
```

### 2.5 Nullable values

Use `null` for known missing values.

Do not use empty strings to represent missing values.

### 2.6 Unknown classifications

Use the approved `UNKNOWN` or `NOT_MENTIONED` enum value instead of guessing.

### 2.7 Request correlation

The API should accept an optional request header:

```http
X-Request-ID: req-client-generated-id
```

The API must return a request ID in error responses.

### 2.8 Authentication boundary

This contract does not include public authentication endpoints.

When deployed publicly, access shall be protected through the approved single-user mechanism described in `03-ARCHITECTURE-DESIGN.md`.

---

## 3. Standard HTTP Status Codes

|  Code | Meaning                                   |
| ----: | ----------------------------------------- |
| `200` | Successful read or update                 |
| `201` | Resource created                          |
| `202` | Background work accepted                  |
| `204` | Successful action with no response body   |
| `400` | Malformed request                         |
| `404` | Resource not found                        |
| `409` | State or uniqueness conflict              |
| `422` | Valid JSON but failed business validation |
| `500` | Unexpected server error                   |
| `503` | Service or dependency unavailable         |

---

## 4. Standard Error Response

All API errors shall use:

```json
{
  "errorCode": "VALIDATION_ERROR",
  "message": "The request contains invalid fields.",
  "requestId": "req_123",
  "timestamp": "2026-06-19T10:30:00.000Z",
  "details": [
    {
      "field": "minimumMatchScore",
      "message": "Must be between 0 and 100."
    }
  ]
}
```

`details` is optional and should be used for field-level or structured errors.

Do not expose stack traces, SQL, internal paths, API keys, or credentials.

---

## 5. Pagination Contract

Paginated endpoints use:

```http
?page=1&pageSize=20
```

Defaults:

```text
page = 1
pageSize = 20
maximum pageSize = 100
```

Response:

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 0,
    "totalPages": 0
  }
}
```

Invalid page values return `422 VALIDATION_ERROR`.

---

# 6. Candidate Profile API

## 6.1 Get profile

```http
GET /profile
```

### Requirement mapping

```text
FR-PROFILE-001
FR-PROFILE-002
```

### Responses

#### `200 OK`

```json
{
  "id": "00000000-0000-0000-0000-000000000001",
  "profileVersion": 3,
  "displayName": "Arafat Hossain",
  "currentLocation": "Siegen, Germany",
  "totalYearsExperience": 5,
  "germanLevel": "A1",
  "englishLevel": "C1",
  "workAuthorization": "STUDENT_RESIDENCE",
  "targetRoles": ["Backend Engineer", "Full-Stack Engineer", "Working Student Software Engineer"],
  "preferredEmploymentTypes": ["WORKING_STUDENT", "FULL_TIME"],
  "preferredLocations": ["Germany", "Remote Europe"],
  "preferredWorkplaceTypes": ["REMOTE", "HYBRID"],
  "minimumMatchScore": 60,
  "germanFilterPreference": "SHOW_WITH_WARNING",
  "skills": [
    {
      "id": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
      "displayName": "Node.js",
      "normalizedName": "node.js",
      "level": "ADVANCED",
      "yearsExperience": 4,
      "priority": 5
    }
  ],
  "createdAt": "2026-06-19T08:00:00.000Z",
  "updatedAt": "2026-06-19T10:00:00.000Z"
}
```

#### `404 PROFILE_NOT_CONFIGURED`

Returned when no active profile exists.

---

## 6.2 Create or update profile

```http
PUT /profile
Content-Type: application/json
```

The endpoint is an upsert because the application supports one profile.

### Requirement mapping

```text
FR-PROFILE-002
FR-PROFILE-003
FR-PROFILE-005
FR-PROFILE-006
FR-PROFILE-007
```

### Request

```json
{
  "displayName": "Arafat Hossain",
  "currentLocation": "Siegen, Germany",
  "totalYearsExperience": 5,
  "germanLevel": "A1",
  "englishLevel": "C1",
  "workAuthorization": "STUDENT_RESIDENCE",
  "targetRoles": ["Backend Engineer", "Full-Stack Engineer", "Working Student Software Engineer"],
  "preferredEmploymentTypes": ["WORKING_STUDENT", "FULL_TIME"],
  "preferredLocations": ["Germany", "Remote Europe"],
  "preferredWorkplaceTypes": ["REMOTE", "HYBRID"],
  "minimumMatchScore": 60,
  "germanFilterPreference": "SHOW_WITH_WARNING",
  "skills": [
    {
      "displayName": "Node.js",
      "level": "ADVANCED",
      "yearsExperience": 4,
      "priority": 5
    },
    {
      "displayName": "TypeScript",
      "level": "ADVANCED",
      "yearsExperience": 4,
      "priority": 5
    }
  ]
}
```

### Validation

- at least one target role;
- `totalYearsExperience >= 0`;
- `minimumMatchScore` between `0` and `100`;
- unique normalized skill names;
- skill priority between `1` and `5`;
- skill experience cannot be negative;
- only approved enum values.

### Responses

#### `200 OK`

Returns the complete profile representation from `GET /profile`.

#### `422 VALIDATION_ERROR`

Returned for invalid profile data.

### Behaviour

When matching-relevant values change:

1. increment `profileVersion`;
2. mark existing job matches stale;
3. return immediately;
4. allow the worker to recalculate asynchronously.

---

## 6.3 Reset profile

```http
DELETE /profile
```

### Requirement mapping

```text
FR-PROFILE-004
```

### Response

#### `204 No Content`

### Behaviour

- delete the active profile;
- delete profile skills;
- delete profile match records through the approved cascade;
- retain jobs, job analyses, sources, and collection history;
- disable new matching until a valid profile is created.

The operation must not delete collected jobs.

---

# 7. Job Sources API

## 7.1 List job sources

```http
GET /job-sources
```

### Response `200 OK`

```json
{
  "items": [
    {
      "id": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
      "name": "Example Greenhouse Board",
      "type": "GREENHOUSE",
      "baseUrl": "https://boards.greenhouse.io/example",
      "enabled": true,
      "schedule": "0 */6 * * *",
      "configuration": {
        "boardToken": "example"
      },
      "lastSuccessfulRunAt": "2026-06-19T06:00:00.000Z",
      "activeRun": null,
      "createdAt": "2026-06-18T10:00:00.000Z",
      "updatedAt": "2026-06-19T06:00:00.000Z"
    }
  ]
}
```

Secrets must never be included in `configuration`.

---

## 7.2 Create job source

```http
POST /job-sources
Content-Type: application/json
```

### Request

```json
{
  "name": "Example Greenhouse Board",
  "type": "GREENHOUSE",
  "baseUrl": "https://boards.greenhouse.io/example",
  "enabled": true,
  "schedule": "0 */6 * * *",
  "configuration": {
    "boardToken": "example"
  }
}
```

### Validation

- unique name;
- supported implemented source type;
- valid URL when required;
- valid cron expression when provided;
- collector-specific configuration schema;
- no secret fields in persisted configuration.

### Responses

#### `201 Created`

Returns the created source.

#### `409 SOURCE_NAME_EXISTS`

#### `422 INVALID_SOURCE_CONFIGURATION`

---

## 7.3 Update job source

```http
PATCH /job-sources/{sourceId}
Content-Type: application/json
```

Only provided fields are updated.

### Request example

```json
{
  "enabled": false,
  "schedule": null
}
```

### Responses

#### `200 OK`

Returns the updated source.

#### `404 JOB_SOURCE_NOT_FOUND`

#### `409 SOURCE_NAME_EXISTS`

#### `422 INVALID_SOURCE_CONFIGURATION`

### Source deletion policy

There is no `DELETE /job-sources/:id` endpoint.

To remove a source from active use, disable it using `PATCH /job-sources/{sourceId}` with `{ "enabled": false }`.

Physical deletion is intentionally omitted because:

- source references on historical jobs would lose their relationship;
- collector-run history remains useful for operational debugging.

If a source must be permanently removed, delete it directly through a database migration with explicit approval.

---

## 7.4 Start manual source run

```http
POST /job-sources/{sourceId}/run
```

### Requirement mapping

```text
FR-SOURCE-006
FR-RUN-001
FR-RUN-004
FR-RUN-005
```

### Response

#### `202 Accepted`

```json
{
  "runId": "99b6d0f7-6312-4ef3-bb3d-ece99788e503",
  "sourceId": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
  "triggerType": "MANUAL",
  "status": "PENDING",
  "createdAt": "2026-06-19T10:30:00.000Z"
}
```

### Errors

| Status | Error code                     | Condition                                   |
| -----: | ------------------------------ | ------------------------------------------- |
|  `404` | `JOB_SOURCE_NOT_FOUND`         | Source does not exist                       |
|  `409` | `ACTIVE_COLLECTION_RUN_EXISTS` | Source already has a pending or running run |
|  `422` | `SOURCE_DISABLED`              | Source is disabled                          |
|  `422` | `INVALID_SOURCE_CONFIGURATION` | Configuration is invalid                    |

### Behaviour

The endpoint only creates a `PENDING` collection-run record.

It shall not:

- scrape the source;
- wait for completion;
- call the worker directly.

---

# 8. Jobs API

## 8.1 List jobs

```http
GET /jobs
```

### Query parameters

| Parameter           | Type          | Default            | Description                                      |
| ------------------- | ------------- | ------------------ | ------------------------------------------------ |
| `q`                 | string        | —                  | Search title, company, location, and skill terms |
| `page`              | integer       | `1`                | Page number                                      |
| `pageSize`          | integer       | `20`               | Items per page                                   |
| `recommendation`    | CSV enum      | —                  | Match recommendation filter                      |
| `minScore`          | integer       | profile preference | Minimum match score                              |
| `maxScore`          | integer       | `100`              | Maximum match score                              |
| `sourceId`          | CSV UUID      | —                  | Source filter                                    |
| `employmentType`    | CSV enum      | —                  | Employment-type filter                           |
| `workplaceType`     | CSV enum      | —                  | Workplace filter                                 |
| `germanRequirement` | CSV enum      | —                  | German-requirement filter                        |
| `location`          | string        | —                  | Location search/filter                           |
| `publishedFrom`     | ISO date-time | —                  | Earliest publication date                        |
| `publishedTo`       | ISO date-time | —                  | Latest publication date                          |
| `saved`             | boolean       | —                  | Saved-state filter                               |
| `hidden`            | boolean       | `false`            | Hidden-state filter                              |
| `active`            | boolean       | `true`             | Active-state filter                              |
| `analysisStatus`    | CSV enum      | —                  | Analysis status filter                           |
| `sort`              | enum          | `BEST_MATCH`       | Sort mode                                        |

### Allowed `analysisStatus` values

```text
PENDING
PROCESSING
COMPLETED
FAILED
NOT_REQUIRED
```

The UI convenience filter "Not Analyzed" maps to `analysisStatus=PENDING,FAILED` or to jobs with no analysis record.

### Sort values

```text
BEST_MATCH
NEWEST_PUBLISHED
NEWEST_COLLECTED
LANGUAGE_COMPATIBILITY
COMPANY_ASC
TITLE_ASC
```

### Example

```http
GET /jobs?employmentType=WORKING_STUDENT,FULL_TIME&germanRequirement=NOT_MENTIONED,OPTIONAL&minScore=70&sort=BEST_MATCH&page=1&pageSize=20
```

### Response `200 OK`

```json
{
  "items": [
    {
      "id": "3dfc86c8-7e77-435a-8599-41ec4c0091de",
      "title": "Working Student Backend Engineering",
      "company": {
        "id": "7771e256-06d4-44ab-aace-b21b506dfb6c",
        "name": "Example GmbH"
      },
      "location": "Berlin, Germany",
      "employmentType": "WORKING_STUDENT",
      "workplaceType": "HYBRID",
      "publishedAt": "2026-06-18T08:00:00.000Z",
      "lastCollectedAt": "2026-06-19T06:00:00.000Z",
      "active": true,
      "saved": false,
      "hidden": false,
      "preferredSource": {
        "sourceId": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
        "sourceName": "Example Greenhouse Board",
        "originalUrl": "https://boards.greenhouse.io/example/jobs/123"
      },
      "analysis": {
        "status": "COMPLETED",
        "germanRequirement": "OPTIONAL",
        "germanLevel": null
      },
      "match": {
        "overallScore": 88,
        "recommendation": "STRONG_MATCH",
        "matchedSkills": ["Node.js", "TypeScript"],
        "mainConcern": "AWS is preferred but not present as a high-priority profile skill.",
        "stale": false
      }
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 46,
    "totalPages": 3
  }
}
```

### Notes

- `analysis` may be `null`;
- `match` may be `null` when no valid profile or analysis exists;
- stale match results must be identified using `stale: true`;
- the frontend must not calculate or modify scores;
- `match.mainConcern` is derived from the first entry in `job_matches.concerns`. When `concerns` is empty, `mainConcern` is `null`. The API is responsible for selecting and returning this value; the frontend must not derive it.

---

## 8.2 Get job details

```http
GET /jobs/{jobId}
```

### Response `200 OK`

```json
{
  "id": "3dfc86c8-7e77-435a-8599-41ec4c0091de",
  "title": "Working Student Backend Engineering",
  "normalizedTitle": "working student backend engineering",
  "company": {
    "id": "7771e256-06d4-44ab-aace-b21b506dfb6c",
    "name": "Example GmbH",
    "websiteUrl": "https://example.com"
  },
  "location": "Berlin, Germany",
  "employmentType": "WORKING_STUDENT",
  "workplaceType": "HYBRID",
  "descriptionText": "Sanitized job description...",
  "salary": {
    "minimum": null,
    "maximum": null,
    "currency": null
  },
  "publishedAt": "2026-06-18T08:00:00.000Z",
  "expiresAt": null,
  "firstCollectedAt": "2026-06-18T09:00:00.000Z",
  "lastCollectedAt": "2026-06-19T06:00:00.000Z",
  "active": true,
  "saved": false,
  "hidden": false,
  "sourceReferences": [
    {
      "sourceId": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
      "sourceName": "Example Greenhouse Board",
      "sourceType": "GREENHOUSE",
      "externalJobId": "123",
      "originalUrl": "https://boards.greenhouse.io/example/jobs/123",
      "firstSeenAt": "2026-06-18T09:00:00.000Z",
      "lastSeenAt": "2026-06-19T06:00:00.000Z"
    }
  ],
  "analysis": {
    "status": "COMPLETED",
    "requiredSkills": ["Node.js", "TypeScript", "PostgreSQL"],
    "preferredSkills": ["AWS"],
    "germanRequirement": "OPTIONAL",
    "germanLevel": null,
    "englishRequirement": "REQUIRED",
    "minimumYearsExperience": 1,
    "seniority": "WORKING_STUDENT",
    "employmentType": "WORKING_STUDENT",
    "workplaceType": "HYBRID",
    "educationRequirements": ["Currently enrolled in a relevant degree"],
    "evidence": [
      {
        "category": "LANGUAGE",
        "text": "Our company language is English."
      }
    ],
    "confidence": 0.94,
    "analyzedAt": "2026-06-19T06:01:00.000Z"
  },
  "match": {
    "overallScore": 88,
    "recommendation": "STRONG_MATCH",
    "componentScores": {
      "skills": 92,
      "language": 100,
      "experience": 85,
      "role": 95,
      "employmentType": 100,
      "location": 75,
      "workAuthorization": 80
    },
    "matchedSkills": ["Node.js", "TypeScript", "PostgreSQL"],
    "missingSkills": ["AWS"],
    "strengths": [
      "The required backend technologies match the profile.",
      "German is not mandatory."
    ],
    "concerns": ["The role is hybrid in Berlin.", "AWS is preferred."],
    "appliedPenalties": [],
    "scoringVersion": "1.0",
    "profileVersion": 3,
    "analysisVersion": "1.0",
    "stale": false,
    "calculatedAt": "2026-06-19T06:01:01.000Z"
  }
}
```

### Error

#### `404 JOB_NOT_FOUND`

---

## 8.3 Save job

```http
POST /jobs/{jobId}/save
```

The operation is idempotent.

### Response `200 OK`

```json
{
  "jobId": "3dfc86c8-7e77-435a-8599-41ec4c0091de",
  "saved": true,
  "savedAt": "2026-06-19T10:30:00.000Z"
}
```

### Error

#### `404 JOB_NOT_FOUND`

Saving does not create application-tracking data.

---

## 8.4 Unsave job

```http
DELETE /jobs/{jobId}/save
```

The operation is idempotent.

### Response

#### `204 No Content`

### Error

#### `404 JOB_NOT_FOUND`

---

## 8.5 Hide job

```http
POST /jobs/{jobId}/hide
```

The operation is idempotent.

### Response `200 OK`

```json
{
  "jobId": "3dfc86c8-7e77-435a-8599-41ec4c0091de",
  "hidden": true,
  "hiddenAt": "2026-06-19T10:30:00.000Z"
}
```

### Error

#### `404 JOB_NOT_FOUND`

A saved job may also be hidden.

---

## 8.6 Unhide job

```http
DELETE /jobs/{jobId}/hide
```

The operation is idempotent.

### Response

#### `204 No Content`

### Error

#### `404 JOB_NOT_FOUND`

---

# 9. Collection Runs API

## 9.1 List collection runs

```http
GET /collector-runs
```

### Query parameters

| Parameter     | Type     | Description                 |
| ------------- | -------- | --------------------------- |
| `sourceId`    | UUID     | Filter by source            |
| `status`      | CSV enum | Filter by run status        |
| `triggerType` | CSV enum | Manual, scheduled, or retry |
| `page`        | integer  | Page                        |
| `pageSize`    | integer  | Page size                   |

### Response `200 OK`

```json
{
  "items": [
    {
      "id": "99b6d0f7-6312-4ef3-bb3d-ece99788e503",
      "source": {
        "id": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
        "name": "Example Greenhouse Board",
        "type": "GREENHOUSE"
      },
      "triggerType": "MANUAL",
      "status": "COMPLETED",
      "statistics": {
        "jobsDiscovered": 30,
        "jobsCreated": 12,
        "jobsUpdated": 16,
        "duplicatesDetected": 2,
        "jobsSkipped": 0,
        "analysisFailures": 1
      },
      "retryCount": 0,
      "startedAt": "2026-06-19T10:30:02.000Z",
      "finishedAt": "2026-06-19T10:31:14.000Z",
      "durationMs": 72000,
      "errorSummary": null,
      "createdAt": "2026-06-19T10:30:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

---

## 9.2 Get collection-run details

```http
GET /collector-runs/{runId}
```

### Response `200 OK`

```json
{
  "id": "99b6d0f7-6312-4ef3-bb3d-ece99788e503",
  "source": {
    "id": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
    "name": "Example Greenhouse Board",
    "type": "GREENHOUSE"
  },
  "triggerType": "MANUAL",
  "status": "PARTIAL",
  "statistics": {
    "jobsDiscovered": 30,
    "jobsCreated": 12,
    "jobsUpdated": 15,
    "duplicatesDetected": 2,
    "jobsSkipped": 1,
    "analysisFailures": 1
  },
  "retryCount": 0,
  "startedAt": "2026-06-19T10:30:02.000Z",
  "finishedAt": "2026-06-19T10:31:14.000Z",
  "heartbeatAt": "2026-06-19T10:31:12.000Z",
  "errorSummary": "Two jobs could not be fully processed.",
  "errors": [
    {
      "id": "89833555-e24f-48c7-b58f-a2ce7f4e725a",
      "stage": "ANALYSIS",
      "errorCode": "AI_OUTPUT_INVALID",
      "message": "The AI provider returned invalid structured output.",
      "externalJobId": "456",
      "sourceUrl": "https://boards.greenhouse.io/example/jobs/456",
      "retryable": true,
      "createdAt": "2026-06-19T10:30:45.000Z"
    }
  ],
  "createdAt": "2026-06-19T10:30:00.000Z",
  "updatedAt": "2026-06-19T10:31:14.000Z"
}
```

### Error

#### `404 COLLECTOR_RUN_NOT_FOUND`

---

## 9.3 Retry failed collection run

```http
POST /collector-runs/{runId}/retry
```

### Allowed original statuses

```text
FAILED
PARTIAL
```

### Response `202 Accepted`

```json
{
  "runId": "cd9cf5e3-4f5e-4f50-bbbb-9906ced9ccb2",
  "sourceId": "8c52cb13-f1d5-493c-bd9a-826dfa64ffda",
  "triggerType": "RETRY",
  "status": "PENDING",
  "retryOfRunId": "99b6d0f7-6312-4ef3-bb3d-ece99788e503",
  "createdAt": "2026-06-19T10:40:00.000Z"
}
```

### Errors

| Status | Error code                     | Condition                             |
| -----: | ------------------------------ | ------------------------------------- |
|  `404` | `COLLECTOR_RUN_NOT_FOUND`      | Original run does not exist           |
|  `409` | `RUN_NOT_RETRYABLE`            | Original run is not failed or partial |
|  `409` | `ACTIVE_COLLECTION_RUN_EXISTS` | Source already has an active run      |
|  `422` | `SOURCE_DISABLED`              | Source is disabled                    |

---

# 10. Dashboard API

## 10.1 Get dashboard summary

```http
GET /dashboard/summary
```

The endpoint returns summary data only.

Job cards should be loaded from `GET /jobs`.

### Response `200 OK`

```json
{
  "profileConfigured": true,
  "counts": {
    "activeJobs": 1240,
    "newJobsLast24Hours": 38,
    "strongMatches": 16,
    "savedJobs": 9,
    "hiddenJobs": 27,
    "notAnalyzedJobs": 4
  },
  "latestCollectionRun": {
    "id": "99b6d0f7-6312-4ef3-bb3d-ece99788e503",
    "sourceName": "Example Greenhouse Board",
    "status": "COMPLETED",
    "finishedAt": "2026-06-19T10:31:14.000Z",
    "jobsCreated": 12,
    "jobsUpdated": 16
  }
}
```

When no profile exists:

```json
{
  "profileConfigured": false,
  "counts": {
    "activeJobs": 1240,
    "newJobsLast24Hours": 38,
    "strongMatches": 0,
    "savedJobs": 9,
    "hiddenJobs": 27,
    "notAnalyzedJobs": 1240
  },
  "latestCollectionRun": null
}
```

---

# 11. Health API

## 11.1 Get health

```http
GET /health
```

### Healthy response `200 OK`

```json
{
  "status": "healthy",
  "service": "job-discovery-matcher-api",
  "database": "healthy",
  "timestamp": "2026-06-19T10:30:00.000Z"
}
```

### Unhealthy response `503 Service Unavailable`

```json
{
  "status": "unhealthy",
  "service": "job-discovery-matcher-api",
  "database": "unavailable",
  "timestamp": "2026-06-19T10:30:00.000Z"
}
```

The health endpoint must not return secrets or detailed infrastructure configuration.

---

# 12. Shared Enum Values

This section lists only values required by API clients. The ERD remains authoritative.

## Language levels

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

## Language requirements

```text
NOT_MENTIONED
OPTIONAL
PREFERRED
REQUIRED
```

## Employment types

```text
FULL_TIME
PART_TIME
WORKING_STUDENT
INTERNSHIP
CONTRACT
TEMPORARY
UNKNOWN
```

## Workplace types

```text
REMOTE
HYBRID
ONSITE
UNKNOWN
```

## Skill levels

```text
BEGINNER
INTERMEDIATE
ADVANCED
EXPERT
```

## German filter preferences

```text
HIDE_INCOMPATIBLE
SHOW_WITH_WARNING
SHOW_ALL
```

## Match recommendations

```text
STRONG_MATCH
GOOD_MATCH
PARTIAL_MATCH
LOW_MATCH
NOT_ANALYZED
```

## Analysis statuses

These are the values stored in `job_analyses.status`:

```text
PENDING
PROCESSING
COMPLETED
FAILED
NOT_REQUIRED
```

`NOT_ANALYZED` is a derived display state — not a stored enum value. The API returns it in job list and detail responses when no completed analysis exists for a job. The `analysisStatus` query filter accepts the stored enum values above.

## Collection-run statuses

```text
PENDING
RUNNING
COMPLETED
PARTIAL
FAILED
CANCELLED
```

## Collection trigger types

```text
MANUAL
SCHEDULED
RETRY
```

---

# 13. Error Codes

Use stable machine-readable error codes.

## General

```text
VALIDATION_ERROR
RESOURCE_NOT_FOUND
CONFLICT
INTERNAL_ERROR
SERVICE_UNAVAILABLE
```

## Profile

```text
PROFILE_NOT_CONFIGURED
INVALID_PROFILE
```

## Job sources

```text
JOB_SOURCE_NOT_FOUND
SOURCE_NAME_EXISTS
SOURCE_DISABLED
INVALID_SOURCE_CONFIGURATION
UNSUPPORTED_SOURCE_TYPE
ACTIVE_COLLECTION_RUN_EXISTS
```

## Jobs

```text
JOB_NOT_FOUND
```

## Collection runs

```text
COLLECTOR_RUN_NOT_FOUND
RUN_NOT_RETRYABLE
```

---

# 14. API Behaviour Rules

## 14.1 Idempotent operations

These operations must be idempotent:

```text
PUT    /profile
POST   /jobs/:id/save
DELETE /jobs/:id/save
POST   /jobs/:id/hide
DELETE /jobs/:id/hide
```

Repeated calls must not create duplicate state.

## 14.2 Manual and retry runs

Manual and retry requests are not globally idempotent, but the API must reject a second active run for the same source.

## 14.3 No worker API

Do not add:

```text
/internal/worker/*
/jobs/process
/jobs/analyze
/jobs/match
```

The worker reads and writes database-backed processing state directly.

## 14.4 No out-of-scope endpoints

Do not add APIs for:

- users;
- roles;
- admin;
- notifications;
- applications;
- resumes;
- cover letters;
- extension synchronization;
- billing.

## 14.5 Sanitized content

The API may return sanitized plain text or approved sanitized HTML.

It must never return unsafe raw scraped HTML to the frontend.

---

# 15. Frontend Usage Mapping

| Frontend screen/action | Endpoint                                          |
| ---------------------- | ------------------------------------------------- |
| Dashboard summary      | `GET /dashboard/summary`                          |
| Dashboard job cards    | `GET /jobs`                                       |
| Jobs list              | `GET /jobs`                                       |
| Saved tab              | `GET /jobs?saved=true`                            |
| Hidden tab             | `GET /jobs?hidden=true`                           |
| Not Analyzed tab       | `GET /jobs?analysisStatus=PENDING,FAILED`         |
| Job details            | `GET /jobs/{jobId}`                               |
| Save                   | `POST /jobs/{jobId}/save`                         |
| Unsave                 | `DELETE /jobs/{jobId}/save`                       |
| Hide                   | `POST /jobs/{jobId}/hide`                         |
| Unhide                 | `DELETE /jobs/{jobId}/hide`                       |
| Profile page           | `GET /profile`, `PUT /profile`, `DELETE /profile` |
| Source list            | `GET /job-sources`                                |
| Create source          | `POST /job-sources`                               |
| Edit source            | `PATCH /job-sources/{sourceId}`                   |
| Run source             | `POST /job-sources/{sourceId}/run`                |
| Collection history     | `GET /collector-runs`                             |
| Run details            | `GET /collector-runs/{runId}`                     |
| Retry run              | `POST /collector-runs/{runId}/retry`              |

---

# 16. Contract Completion Criteria

The API implementation is complete when:

- every listed endpoint is implemented;
- request DTOs have runtime validation;
- responses match this document;
- errors use the standard structure;
- pagination is consistent;
- profile changes mark matches stale;
- manual runs create `PENDING` database records only;
- jobs can be filtered, sorted, saved, and hidden;
- source and run conflicts return correct errors;
- unsafe scraped content is never returned;
- API tests cover success, validation, not-found, and conflict paths;
- no out-of-scope endpoint groups exist.

---

## 17. Final API Surface

```text
/profile
/job-sources
/jobs
/collector-runs
/dashboard
/health
```

This is the approved initial API contract.

Do not expand the API without an approved requirement.
