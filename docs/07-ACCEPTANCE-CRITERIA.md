# Acceptance Criteria

**Project:** Job Discovery Matcher  
**Document:** `07-ACCEPTANCE-CRITERIA.md`  
**Version:** 1.0  
**Status:** Approved acceptance baseline  
**Audience:** AI coding agents, developers, QA, and reviewers  
**Scope:** Single-user personal web application

---

## 1. Purpose

This document defines the conditions that must be satisfied before a feature or release is considered complete.

Acceptance criteria are written to be:

- testable;
- unambiguous;
- traceable to the SRS;
- suitable for automated or manual verification.

The SRS defines required behaviour. This document defines how that behaviour is accepted.

---

## 2. Usage Rules

### 2.1 Requirement mapping

Each acceptance criterion references the related requirement IDs.

Example:

```text
Related requirements:
FR-MATCH-004
FR-MATCH-009
BR-004
```

### 2.2 Scenario format

Use:

```text
Given
When
Then
And
```

### 2.3 Completion rule

A feature is not complete when:

- only the happy path works;
- required error behaviour is missing;
- required tests are absent;
- the UI and API disagree;
- the implementation violates the approved scope.

### 2.4 Priority

- **Must:** required for the initial product;
- **Should:** expected after the core vertical slice;
- **Could:** optional later improvement.

---

# 3. Candidate Profile

## AC-PROFILE-001 — Create the first profile

**Priority:** Must  
**Related requirements:** `FR-PROFILE-001`, `FR-PROFILE-002`, `FR-PROFILE-003`

**Given** no candidate profile exists  
**When** the user submits a valid profile  
**Then** exactly one profile shall be created  
**And** the response shall include `profileVersion = 1`  
**And** the profile shall be returned by `GET /profile`.

---

## AC-PROFILE-002 — Update an existing profile

**Priority:** Must  
**Related requirements:** `FR-PROFILE-003`, `FR-PROFILE-006`, `FR-PROFILE-007`

**Given** a profile already exists  
**When** the user changes matching-relevant data and saves  
**Then** the existing profile shall be updated rather than duplicated  
**And** `profileVersion` shall increment  
**And** existing job matches shall be marked stale  
**And** the API response shall not wait for all recalculations to finish.

---

## AC-PROFILE-003 — Reject invalid profile data

**Priority:** Must  
**Related requirements:** `FR-PROFILE-005`

**Given** the profile form contains one or more invalid values  
**When** the user submits it  
**Then** the API shall return `422 VALIDATION_ERROR`  
**And** invalid fields shall be identified  
**And** no partial profile update shall be persisted.

Examples of invalid data:

- no target roles;
- negative experience;
- duplicate normalized skill names;
- skill priority outside `1–5`;
- unsupported enum values;
- minimum score outside `0–100`.

---

## AC-PROFILE-004 — Reset the profile

**Priority:** Must  
**Related requirements:** `FR-PROFILE-004`

**Given** a candidate profile exists  
**When** the user confirms profile reset  
**Then** the profile and profile skills shall be removed  
**And** existing job matches shall be removed  
**And** collected jobs and analyses shall remain  
**And** matching shall remain disabled until a new valid profile is created.

---

## AC-PROFILE-005 — Cancel profile reset

**Priority:** Must  
**Related requirements:** `FR-PROFILE-004`, `UX-AC-008`

**Given** the reset confirmation dialog is open  
**When** the user selects Cancel  
**Then** the profile shall remain unchanged  
**And** no match data shall be deleted.

---

# 4. Job Sources

## AC-SOURCE-001 — Create a valid source

**Priority:** Must  
**Related requirements:** `FR-SOURCE-001`, `FR-SOURCE-002`, `FR-SOURCE-005`

**Given** a supported source type and valid configuration  
**When** the user creates the source  
**Then** the source shall be persisted  
**And** returned with a generated ID  
**And** no secret value shall be returned or stored in normal configuration.

---

## AC-SOURCE-002 — Reject unsupported source type

**Priority:** Must  
**Related requirements:** `FR-SOURCE-005`, `FR-SOURCE-007`

**Given** a source type is not implemented  
**When** the user submits the source  
**Then** the API shall return `422 UNSUPPORTED_SOURCE_TYPE`  
**And** no source record shall be created.

---

## AC-SOURCE-003 — Disable a source

**Priority:** Must  
**Related requirements:** `FR-SOURCE-004`

**Given** an enabled source exists  
**When** the user disables it  
**Then** the source shall remain stored  
**And** it shall not be selected for scheduled collection  
**And** its historical runs and job references shall remain available.

---

## AC-SOURCE-004 — Reject duplicate source name

**Priority:** Must  
**Related requirements:** `FR-SOURCE-001`

**Given** a source with the same name already exists  
**When** another source is created with that name  
**Then** the API shall return `409 SOURCE_NAME_EXISTS`.

---

## AC-SOURCE-005 — Queue a manual run

**Priority:** Must  
**Related requirements:** `FR-SOURCE-006`, `FR-RUN-001`, `FR-RUN-004`

**Given** an enabled, valid source with no active run  
**When** the user selects Run Now  
**Then** the API shall create a `PENDING` collection run  
**And** return `202 Accepted` with the run ID  
**And** the API shall not perform scraping directly.

---

## AC-SOURCE-006 — Prevent overlapping active runs

**Priority:** Must  
**Related requirements:** `FR-RUN-005`

**Given** a source already has a `PENDING` or `RUNNING` run  
**When** another manual run is requested  
**Then** the API shall return `409 ACTIVE_COLLECTION_RUN_EXISTS`  
**And** no second active run shall be created.

---

## AC-SOURCE-007 — Reject manual run for disabled source

**Priority:** Must  
**Related requirements:** `FR-SOURCE-004`, `FR-SOURCE-006`

**Given** a source is disabled  
**When** the user requests a manual run  
**Then** the API shall return `422 SOURCE_DISABLED`.

---

# 5. Collection Runs and Worker Coordination

## AC-RUN-001 — Worker claims one pending run

**Priority:** Must  
**Related requirements:** `FR-RUN-004`

**Given** one pending collection run exists  
**When** the worker polling cycle executes  
**Then** the worker shall claim the run exactly once  
**And** update it to `RUNNING`  
**And** set `startedAt` and `heartbeatAt`.

---

## AC-RUN-002 — Complete a successful run

**Priority:** Must  
**Related requirements:** `FR-RUN-002`, `FR-RUN-003`

**Given** all discovered jobs are processed successfully  
**When** collection finishes  
**Then** the run status shall be `COMPLETED`  
**And** statistics shall reflect the processed results  
**And** `finishedAt` shall be recorded.

---

## AC-RUN-003 — Record a partial run

**Priority:** Must  
**Related requirements:** `FR-RUN-003`, `ERR-004`

**Given** at least one job succeeds and at least one job fails  
**When** the run finishes  
**Then** the run status shall be `PARTIAL`  
**And** successful jobs shall remain persisted  
**And** processing errors shall be recorded.

---

## AC-RUN-004 — Isolate one job failure

**Priority:** Must  
**Related requirements:** `FR-RUN-007`

**Given** one job in a source response is malformed  
**When** the worker processes the source  
**Then** the malformed job shall be recorded as an error  
**And** remaining jobs shall continue processing  
**And** the source run shall not automatically become fully failed.

---

## AC-RUN-005 — Isolate one source failure

**Priority:** Must  
**Related requirements:** `FR-RUN-006`, `BR-002`

**Given** two sources are due  
**And** one source fails  
**When** the worker processes both  
**Then** the second source shall continue independently  
**And** only the failing run shall record the source error.

---

## AC-RUN-006 — Retry recoverable failure

**Priority:** Should  
**Related requirements:** `FR-OPS-004`

**Given** a run has status `FAILED` or `PARTIAL`  
**And** the source is enabled  
**And** no active run exists  
**When** the user selects Retry  
**Then** a new `PENDING` run shall be created with trigger type `RETRY`  
**And** the original run shall remain unchanged.

---

## AC-RUN-007 — Reject non-retryable run

**Priority:** Should  
**Related requirements:** `FR-OPS-004`

**Given** a run has status `COMPLETED`, `RUNNING`, `PENDING`, or `CANCELLED`  
**When** retry is requested  
**Then** the API shall return `409 RUN_NOT_RETRYABLE`.

---

## AC-RUN-008 — Recover abandoned run

**Priority:** Should  
**Related requirements:** `FR-RUN-008`

**Given** a run remains `RUNNING` beyond the approved heartbeat threshold  
**When** worker recovery executes  
**Then** the run shall be marked failed or returned to retry according to the configured recovery rule  
**And** no duplicate job shall be created during reprocessing.

---

# 6. Collection and Normalization

## AC-COLLECT-001 — Accept minimum valid raw job

**Priority:** Must  
**Related requirements:** `FR-COLLECT-002`, `FR-COLLECT-004`

**Given** a collector returns title, company, source, URL, and collection timestamp  
**When** optional fields are absent  
**Then** the raw job shall still be accepted for normalization.

---

## AC-COLLECT-002 — Reject incomplete required raw job

**Priority:** Must  
**Related requirements:** `FR-COLLECT-002`, Job validation rules

**Given** a raw job is missing title, company, source, or URL  
**When** it is processed  
**Then** it shall not be persisted as a valid job  
**And** a structured processing error shall be recorded.

---

## AC-COLLECT-003 — Respect timeout and retry limit

**Priority:** Must  
**Related requirements:** `FR-COLLECT-005`, `FR-COLLECT-006`

**Given** a source request times out  
**When** the collector retries  
**Then** retries shall not exceed the configured maximum  
**And** the final failure shall be recorded if all retries fail.

---

## AC-NORM-001 — Normalize employment type

**Priority:** Must  
**Related requirements:** `FR-NORM-001`, `FR-NORM-004`

**Given** a source provides a known Working Student phrase  
**When** normalization runs  
**Then** the stored employment type shall be `WORKING_STUDENT`.

Unknown text shall result in `UNKNOWN`, not a guessed value.

---

## AC-NORM-002 — Sanitize job description

**Priority:** Must  
**Related requirements:** `FR-NORM-003`, `FR-DETAIL-004`

**Given** a source description contains unsafe HTML or scripts  
**When** normalization completes  
**Then** unsafe content shall not be stored for frontend rendering  
**And** the job detail page shall show safe sanitized content only.

---

## AC-NORM-003 — Detect material content change

**Priority:** Must  
**Related requirements:** `FR-NORM-006`, `FR-DUP-004`

**Given** an existing job is collected again  
**When** matching-relevant description content changes  
**Then** the content hash shall change  
**And** the job analysis shall be marked for recalculation.

---

# 7. Deduplication

## AC-DUP-001 — Same source and external ID

**Priority:** Must  
**Related requirements:** `FR-DUP-001`, `FR-DUP-002`

**Given** an existing source reference has the same source ID and external job ID  
**When** the job is collected again  
**Then** no new canonical job shall be created  
**And** the existing reference shall update `lastSeenAt`.

---

## AC-DUP-002 — Same canonical URL

**Priority:** Must  
**Related requirements:** `FR-DUP-001`, `FR-DUP-002`

**Given** an existing source reference has the same normalized canonical URL  
**When** it is collected again without an external ID  
**Then** the existing job shall be updated rather than duplicated.

---

## AC-DUP-003 — Same job on multiple sources

**Priority:** Must  
**Related requirements:** `FR-DUP-005`

**Given** the same role appears on two supported sources  
**When** deduplication identifies them as the same canonical job  
**Then** one job record shall be shown  
**And** both source references shall remain stored  
**And** the detail page shall expose both references.

---

## AC-DUP-004 — Do not merge distinct jobs

**Priority:** Must  
**Related requirements:** `FR-DUP-001`

**Given** two jobs share company, title, and location but have materially different descriptions or external identities  
**When** deduplication runs  
**Then** the jobs shall remain separate.

---

# 8. Requirement Analysis

## AC-ANALYSIS-001 — Deterministic extraction first

**Priority:** Must  
**Related requirements:** `FR-ANALYSIS-005`

**Given** a job explicitly states “German C1 required”  
**When** requirement analysis runs  
**Then** deterministic rules shall identify `germanRequirement = REQUIRED`  
**And** `germanLevel = C1`  
**And** no AI call shall be required for those fields.

---

## AC-ANALYSIS-002 — Use AI for unresolved fields

**Priority:** Should  
**Related requirements:** `FR-ANALYSIS-006`

**Given** required and preferred skills are ambiguous after deterministic parsing  
**When** AI analysis is enabled  
**Then** the AI provider may extract unresolved fields  
**And** the output must pass runtime schema validation before persistence.

---

## AC-ANALYSIS-003 — Reject invalid AI output

**Priority:** Must  
**Related requirements:** `FR-ANALYSIS-007`, `FR-ANALYSIS-008`

**Given** the AI provider returns invalid structured output  
**When** validation fails  
**Then** the invalid result shall not be stored as completed analysis  
**And** the system shall retry within the configured limit or mark the analysis `FAILED`.

---

## AC-ANALYSIS-004 — Preserve job after analysis failure

**Priority:** Must  
**Related requirements:** `FR-ANALYSIS-010`, `NFR-REL-003`

**Given** a job is normalized successfully  
**And** analysis fails  
**When** processing ends  
**Then** the job shall remain stored and visible  
**And** its analysis state shall be `FAILED` or Not Analyzed  
**And** no artificial zero score shall be displayed.

---

## AC-ANALYSIS-005 — Store evidence

**Priority:** Must  
**Related requirements:** `FR-ANALYSIS-002`, `BR-005`

**Given** a language or skill requirement is extracted  
**When** analysis is completed  
**Then** the result shall store supporting evidence when available  
**And** the UI shall be able to display that evidence on the detail page.

---

# 9. Match Scoring

## AC-MATCH-001 — Deterministic result

**Priority:** Must  
**Related requirements:** `FR-MATCH-004`, `BR-004`

**Given** the same profile version, analysis version, and scoring version  
**When** matching is calculated repeatedly  
**Then** the component and overall scores shall be identical.

---

## AC-MATCH-002 — Score range

**Priority:** Must  
**Related requirements:** `FR-MATCH-003`

**Given** any valid profile and analysis  
**When** scores are calculated  
**Then** every component score and the overall score shall be an integer between `0` and `100`.

---

## AC-MATCH-003 — Strong technical fit

**Priority:** Must  
**Related requirements:** `FR-MATCH-002`, `FR-MATCH-006`

**Given** a job requires profile skills such as Node.js and TypeScript  
**And** those skills are present with high priority and suitable experience  
**When** matching runs  
**Then** those skills shall appear under matched skills  
**And** the skill score shall reflect the strong compatibility  
**And** the strengths shall explain the match.

---

## AC-MATCH-004 — Missing required skill

**Priority:** Must  
**Related requirements:** `FR-MATCH-006`

**Given** a job requires a skill absent from the profile  
**When** matching runs  
**Then** the skill shall appear under missing skills  
**And** the skill score shall be reduced according to the scoring rules  
**And** a concern shall be generated when materially relevant.

---

## AC-MATCH-005 — German incompatibility

**Priority:** Must  
**Related requirements:** `FR-MATCH-008`, `FR-MATCH-009`, `SRS-AC-003`

**Given** the profile German level is A1  
**And** a job explicitly requires German C1  
**When** matching runs  
**Then** the language score shall be low  
**And** a visible German-language concern shall be produced  
**And** the configured recommendation cap or filter shall apply.

---

## AC-MATCH-006 — English-friendly role

**Priority:** Must  
**Related requirements:** `FR-MATCH-009`, `SRS-AC-004`

**Given** English is required  
**And** German is optional or not mentioned  
**When** matching runs  
**Then** no German-language incompatibility penalty shall be applied.

---

## AC-MATCH-007 — Recalculate stale result

**Priority:** Must  
**Related requirements:** `FR-MATCH-011`

**Given** an existing match uses an older profile or analysis version  
**When** the worker recalculates it  
**Then** the match shall be updated with current versions  
**And** `isStale` shall become false.

---

# 10. Dashboard and Job List

## AC-DASH-001 — Display ranked jobs

**Priority:** Must  
**Related requirements:** `FR-DASH-001`, `FR-DASH-005`

**Given** active, non-hidden jobs with valid matches exist  
**When** the user opens Jobs or Dashboard  
**Then** jobs shall be ordered by best match by default  
**And** ties shall use publication and collection dates as defined.

---

## AC-DASH-002 — Job card required content

**Priority:** Must  
**Related requirements:** `FR-DASH-002`, `UX-AC-001`

**Given** a completed job match  
**When** the job card is rendered  
**Then** it shall show:

- title;
- company;
- location;
- employment type;
- workplace type;
- source;
- publication date;
- score;
- recommendation;
- German requirement;
- matched skills;
- main concern;
- original-job action.

---

## AC-DASH-003 — Not analyzed presentation

**Priority:** Must  
**Related requirements:** `FR-DASH-003`, `UX-AC-004`

**Given** a job has no completed analysis or valid match  
**When** it is displayed  
**Then** the UI shall show `Not Analyzed` or `Profile Required`  
**And** shall not display `0%`.

---

## AC-DASH-004 — Dashboard summary

**Priority:** Must  
**Related requirements:** `FR-DASH-004`

**Given** jobs and runs exist  
**When** the dashboard loads  
**Then** summary counts shall match persisted data for:

- active jobs;
- jobs collected in the last 24 hours;
- strong matches;
- saved jobs;
- not-analyzed jobs.

---

## AC-DASH-005 — No profile state

**Priority:** Must  
**Related requirements:** `FR-PROFILE-001`, UX Profile-not-configured state

**Given** no candidate profile exists  
**When** the dashboard loads  
**Then** job collection data may still be displayed  
**But** score-based sections shall show that a profile is required  
**And** the user shall be directed to create a profile.

---

# 11. Search, Filters, Sorting, and Pagination

## AC-QUERY-001 — Text search

**Priority:** Must  
**Related requirements:** `FR-QUERY-001`

**Given** collected jobs exist  
**When** the user searches by title, company, skill, or location  
**Then** matching jobs shall be returned  
**And** unrelated jobs shall be excluded.

---

## AC-QUERY-002 — Combined filters

**Priority:** Must  
**Related requirements:** `FR-QUERY-002`

**Given** multiple filters are selected  
**When** the query is applied  
**Then** returned jobs shall satisfy all active filter groups according to the API contract.

Example:

```text
Working Student
AND German Optional or Not Mentioned
AND minimum score 70
```

---

## AC-QUERY-003 — Filter tabs

**Priority:** Must  
**Related requirements:** `FR-QUERY-006`

**Given** the Jobs page is open  
**When** the user selects:

- Strong Matches;
- Saved;
- Hidden;
- Not Analyzed;

**Then** the list shall apply the corresponding filter  
**And** the selected tab shall be represented in the URL.

---

## AC-QUERY-004 — Preserve URL state

**Priority:** Must  
**Related requirements:** `FR-QUERY-005`, `UX-AC-006`

**Given** search, filters, sorting, tab, and page are selected  
**When** the page is refreshed or the user returns from a detail page  
**Then** the same state shall be restored from the URL.

---

## AC-QUERY-005 — Pagination

**Priority:** Must  
**Related requirements:** `FR-QUERY-004`

**Given** more jobs exist than the current page size  
**When** the user moves to another page  
**Then** the API shall return the correct page  
**And** pagination metadata shall be accurate  
**And** page size shall not exceed the approved maximum.

---

# 12. Job Details

## AC-DETAIL-001 — Show complete detail

**Priority:** Must  
**Related requirements:** `FR-DETAIL-001`, `FR-DETAIL-002`

**Given** a job exists  
**When** the user opens its detail page  
**Then** the page shall show normalized job data, source references, analysis, and match details when available.

---

## AC-DETAIL-002 — Safe description

**Priority:** Must  
**Related requirements:** `FR-DETAIL-004`

**Given** scraped content originally contained unsafe HTML  
**When** the description is displayed  
**Then** no executable or unsafe markup shall be rendered.

---

## AC-DETAIL-003 — Open original source

**Priority:** Must  
**Related requirements:** `FR-DETAIL-003`, `AC-010`

**Given** a valid source reference exists  
**When** the user selects Open Original Job  
**Then** the source URL shall open in a new browser tab.

---

## AC-DETAIL-004 — Multiple source references

**Priority:** Must  
**Related requirements:** `FR-DUP-005`

**Given** one canonical job has several source references  
**When** the detail page loads  
**Then** the preferred source shall be prominent  
**And** all available references shall remain accessible.

---

# 13. Saved and Hidden State

## AC-STATE-001 — Save a job

**Priority:** Must  
**Related requirements:** `FR-STATE-001`, `FR-STATE-004`, `UX-AC-002`

**Given** an unsaved job  
**When** the user saves it  
**Then** the saved state shall persist  
**And** the job shall appear under the Saved filter  
**And** no application record shall be created.

---

## AC-STATE-002 — Save is idempotent

**Priority:** Must  
**Related requirements:** API idempotency rules

**Given** a job is already saved  
**When** Save is called again  
**Then** no duplicate state shall be created  
**And** the API shall return the current saved state successfully.

---

## AC-STATE-003 — Hide a job

**Priority:** Must  
**Related requirements:** `FR-STATE-002`, `FR-STATE-003`, `UX-AC-003`

**Given** a visible non-hidden job  
**When** the user hides it  
**Then** it shall disappear from default results  
**And** appear under the Hidden filter.

---

## AC-STATE-004 — Restore hidden job

**Priority:** Must  
**Related requirements:** `FR-STATE-002`

**Given** a hidden job  
**When** the user selects Unhide  
**Then** the hidden state shall be removed  
**And** the job shall return to normal result views when other filters allow it.

---

## AC-STATE-005 — Saved and hidden together

**Priority:** Must  
**Related requirements:** ERD saved/hidden rules

**Given** a job is saved  
**When** the user hides it  
**Then** the saved state shall remain  
**And** the job shall be available in Hidden  
**And** it may also be returned by a combined saved-and-hidden query.

---

# 14. Activity and Expiry

## AC-ACTIVE-001 — Exclude inactive jobs by default

**Priority:** Should  
**Related requirements:** `FR-ACTIVE-004`

**Given** a job is inactive  
**When** the default Jobs view loads  
**Then** the job shall not appear.

---

## AC-ACTIVE-002 — Preserve inactive job history

**Priority:** Should  
**Related requirements:** `FR-ACTIVE-003`

**Given** a job becomes inactive  
**When** it is processed  
**Then** the job, analysis, source references, saved state, and hidden state shall remain stored.

---

# 15. Health and Operational Status

## AC-OPS-001 — Healthy API

**Priority:** Must  
**Related requirements:** `FR-OPS-001`, `FR-OPS-002`

**Given** the API process and database are available  
**When** `GET /health` is called  
**Then** the response shall be `200`  
**And** status shall be `healthy`.

---

## AC-OPS-002 — Database unavailable

**Priority:** Must  
**Related requirements:** `FR-OPS-002`

**Given** the API cannot connect to PostgreSQL  
**When** `GET /health` is called  
**Then** the response shall be `503`  
**And** no credentials or internal connection details shall be exposed.

---

## AC-OPS-003 — View collection history

**Priority:** Must  
**Related requirements:** `FR-OPS-003`

**Given** collection runs exist  
**When** the user opens Collection Runs  
**Then** runs shall be listed with source, trigger, status, statistics, and time information  
**And** run details shall show safe recorded errors.

---

# 16. Error Handling

## AC-ERROR-001 — Standard error structure

**Priority:** Must  
**Related requirements:** `ERR-001`

**Given** an API request fails  
**When** an error response is returned  
**Then** it shall include:

- `errorCode`;
- `message`;
- `requestId`;
- `timestamp`;

**And** `details` when relevant.

---

## AC-ERROR-002 — No internal leakage

**Priority:** Must  
**Related requirements:** `ERR-002`, `NFR-SEC-002`

**Given** an unexpected error occurs  
**When** the API responds or logs the error  
**Then** the client response shall not expose stack traces, SQL, credentials, tokens, or API keys.

---

## AC-ERROR-003 — Preserve user input

**Priority:** Must  
**Related requirements:** UX form error rules

**Given** a profile or source form submission fails validation  
**When** the error is displayed  
**Then** valid entered fields shall remain populated  
**And** field-level errors shall be shown.

---

# 17. Responsive and Accessibility Acceptance

## AC-A11Y-001 — Keyboard navigation

**Priority:** Must  
**Related requirements:** `NFR-A11Y-001`, `UX-AC-010`

**Given** the user uses only a keyboard  
**When** navigating the application  
**Then** they shall be able to:

- navigate pages;
- search and filter;
- open job details;
- save and hide jobs;
- submit profile and source forms;
- confirm or cancel dialogs.

---

## AC-A11Y-002 — Visible focus

**Priority:** Must  
**Related requirements:** `NFR-A11Y-001`

**Given** an interactive element receives keyboard focus  
**When** it is focused  
**Then** a visible focus indicator shall be present.

---

## AC-A11Y-003 — Text status

**Priority:** Must  
**Related requirements:** `NFR-A11Y-001`

**Given** a score, recommendation, or run status is displayed  
**When** the user views it  
**Then** the status shall be communicated with text  
**And** not by colour alone.

---

## AC-RESP-001 — Mobile usability

**Priority:** Must  
**Related requirements:** `UX-AC-009`

**Given** a narrow mobile viewport  
**When** the user opens any primary screen  
**Then** content shall remain readable  
**And** primary actions shall remain usable  
**And** tables shall adapt to cards or controlled scrolling  
**And** no horizontal page overflow shall block normal use.

---

# 18. Performance and Reliability Acceptance

## AC-NFR-001 — Paginated job-list response

**Priority:** Should  
**Related requirements:** `NFR-PERF-001`

**Given** normal personal-use load and an indexed database  
**When** a paginated job-list request is executed  
**Then** it should complete within 1 second, excluding cold-start and infrastructure delays.

---

## AC-NFR-002 — Asynchronous processing

**Priority:** Must  
**Related requirements:** `NFR-PERF-003`

**Given** a source run or match recalculation is active  
**When** the user loads the dashboard  
**Then** normal API reads shall remain available  
**And** the HTTP request shall not wait for collection or AI completion.

---

## AC-NFR-003 — Docker Compose startup

**Priority:** Must  
**Related requirements:** `NFR-DEP-001`, `NFR-DEP-002`

**Given** documented environment variables are configured  
**When** the approved Docker Compose command is run  
**Then** web, API, worker, and PostgreSQL shall start  
**And** the API health endpoint shall become healthy.

---

## AC-NFR-004 — Automated tests avoid live dependencies

**Priority:** Must  
**Related requirements:** `NFR-TEST-002`, `NFR-TEST-003`

**Given** the automated test suite runs  
**When** collector and AI tests execute  
**Then** they shall use stored fixtures and mocks  
**And** shall not require live job sites or live AI provider calls.

---

# 19. Release Acceptance Gate

The initial release is accepted only when all of the following are true:

## Functional

- one candidate profile can be created, updated, and reset;
- one approved job source works end-to-end;
- manual collection creates a pending run;
- the worker claims and completes runs;
- normalization and deduplication work;
- job analysis works or fails gracefully;
- deterministic matches are stored;
- dashboard and job details work;
- filters, sorting, and pagination work;
- save and hide actions work;
- collection history and errors are visible.

## Technical

- web, API, worker, and PostgreSQL run with Docker Compose;
- database migrations apply successfully;
- required indexes and constraints exist;
- no Redis or additional service is required;
- API responses match `05-API-CONTRACT.md`;
- unsafe scraped HTML is not rendered.

## Quality

- formatter, lint, and type checks pass;
- required unit tests pass;
- required integration tests pass;
- the critical E2E flow passes;
- no known critical or high-severity defect remains;
- documentation is current;
- unverified limitations are documented.

---

# 20. Critical E2E Scenario

The minimum release E2E test must verify:

```text
create candidate profile
→ create one supported source
→ queue manual collection
→ worker processes source fixture
→ jobs are normalized
→ duplicates are prevented
→ requirements are analyzed
→ matches are calculated
→ jobs appear in ranked order
→ search/filter works
→ one job is saved
→ one job is hidden
→ states persist after page reload
```

---

# 21. Explicit Non-Acceptance Conditions

The feature or release must not be accepted when:

- duplicate jobs are created on repeated unchanged collection;
- a failed job stops the entire source run;
- the API performs scraping synchronously;
- invalid AI output is stored as completed analysis;
- the frontend calculates match scores;
- German incompatibility is not visible;
- saved jobs create application-tracking data;
- hidden jobs disappear permanently;
- unsafe scraped HTML is rendered;
- required tests were not run;
- the implementation adds admin, notifications, multi-user support, application tracking, or extension integration without approval.

---

# 22. Final Acceptance Boundary

The accepted product performs:

```text
profile configuration
→ source collection
→ normalization
→ deduplication
→ requirement analysis
→ deterministic matching
→ ranked dashboard
→ save and hide
```

No feature outside this boundary is required for the initial release.
