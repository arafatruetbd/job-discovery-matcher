# UX/UI Design Specification

**Project:** Job Discovery Matcher  
**Document:** `06-UX-UI-DESIGN.md`  
**Version:** 1.0  
**Status:** Approved UX/UI baseline  
**Audience:** AI coding agents, frontend developers, and reviewers  
**Product type:** Single-user responsive web application

---

## 1. Purpose

This document defines the user experience and interface requirements for Job Discovery Matcher.

The interface must help one user quickly answer:

```text
Is this job relevant to me?
Why does it match?
Is German required?
What is missing?
Where can I open the original job?
```

This document defines:

- navigation;
- page structure;
- job-card content;
- filters and sorting;
- interaction behaviour;
- loading, empty, and error states;
- responsive behaviour;
- accessibility requirements.

Business rules, database design, and API contracts remain authoritative in their respective documents.

---

## 2. UX Goals

### 2.1 Fast job review

The user should understand the most important compatibility information without opening the full job description.

### 2.2 Clear language compatibility

German-language requirements must be prominent and easy to understand.

### 2.3 Explainable matching

The interface must show the main reasons behind a score, not only a percentage.

### 2.4 Low interaction cost

Common actions must be available directly from the job card:

- open details;
- open original job;
- save;
- hide.

### 2.5 Operational clarity

The user must be able to see whether job collection succeeded, partially succeeded, or failed.

### 2.6 Simple personal workflow

The application is for one user. Do not introduce team, account-management, admin, or notification interfaces.

---

## 3. Design Principles

### Evidence first

Show information derived from the profile and job description.

Do not display unsupported claims such as interview probability.

### Important information first

Prioritize:

1. match score;
2. recommendation;
3. German requirement;
4. employment type;
5. location and workplace type;
6. matched skills;
7. main concern.

### Consistency

Use the same wording, badges, score ranges, and actions throughout the product.

### Calm visual design

The product should feel professional and data-focused.

Avoid:

- excessive gradients;
- gamification;
- decorative animation;
- dense cards;
- unnecessary modals;
- large dashboard chart collections.

### Progressive detail

Show concise information in lists and full evidence on the job-detail page.

---

## 4. Information Architecture

The approved routes are:

```text
/dashboard
/jobs
/jobs/:id
/profile
/sources
/collection-runs
```

There is no separate:

```text
/settings
/saved-jobs
/hidden-jobs
/admin
/notifications
/applications
```

Saved, Hidden, Strong Matches, and Not Analyzed are filters or tabs inside `/jobs`.

---

## 5. Global Application Layout

### 5.1 Desktop layout

```text
+------------------------------------------------------------------+
| Logo / Product Name          Global search        Collection state|
+----------------------+-------------------------------------------+
|                      |                                           |
| Dashboard            | Page header                               |
| Jobs                 | Page actions                              |
| Profile              | Main content                              |
| Sources              |                                           |
| Collection Runs      |                                           |
|                      |                                           |
+----------------------+-------------------------------------------+
```

### 5.2 Navigation items

Use this order:

```text
Dashboard
Jobs
Profile
Sources
Collection Runs
```

### 5.3 Top bar

The top bar may include:

- product name;
- global job search shortcut;
- latest collection status;
- mobile navigation trigger.

Do not add:

- notification bell;
- account switcher;
- team selector;
- admin menu.

### 5.4 Main content width

Use a readable content width.

Recommended behaviour:

- dashboard and forms: constrained width;
- job list: wider layout;
- job detail: readable text column with summary side panel on desktop.

### 5.5 Page header pattern

Each page should use:

```text
Page title
Short description
Primary page action, when applicable
```

Example:

```text
Job Sources
Configure and run the sources used to collect jobs.
[Add Source]
```

---

## 6. Visual Hierarchy

### 6.1 Typography

Use a clear sans-serif font.

Suggested hierarchy:

| Element       | Size guidance |
| ------------- | ------------: |
| Page title    |       28–32px |
| Section title |       20–24px |
| Card title    |       16–18px |
| Body text     |       14–16px |
| Metadata      |       12–14px |

Exact values may follow the chosen UI library.

### 6.2 Spacing

Use a consistent spacing scale based on:

```text
4, 8, 12, 16, 24, 32, 48
```

### 6.3 Semantic colours

Use semantic roles rather than source-specific colours.

| Meaning     | Usage                                    |
| ----------- | ---------------------------------------- |
| Primary     | Main actions and selected navigation     |
| Success     | Strong match, completed run              |
| Information | Good match, running state                |
| Warning     | Partial match, partial run, stale result |
| Danger      | Low match, failed run, validation error  |
| Neutral     | Unknown, not analyzed, inactive          |

Do not communicate status using colour alone.

### 6.4 Match recommendation presentation

Use the same label everywhere:

```text
STRONG_MATCH    → Strong Match
GOOD_MATCH      → Good Match
PARTIAL_MATCH   → Partial Match
LOW_MATCH       → Low Match
NOT_ANALYZED    → Not Analyzed
```

### 6.5 Score display

Display:

```text
88%
Strong Match
```

Do not display false precision such as:

```text
88.37%
```

---

## 7. Shared Components

The application should use reusable components for:

- button;
- icon button;
- text input;
- search input;
- select;
- multi-select;
- checkbox;
- radio group;
- toggle;
- badge;
- tooltip;
- card;
- table;
- pagination;
- drawer;
- modal;
- confirmation dialog;
- inline alert;
- toast;
- loading skeleton;
- empty state;
- error state;
- match-score badge or ring;
- requirement badge;
- job card;
- filter group;
- run-status badge.

Do not create a generic component framework beyond what the application uses.

---

# 8. Dashboard

## 8.1 Route

```text
/dashboard
```

## 8.2 Purpose

Provide a quick overview of the latest job data and direct access to relevant jobs.

## 8.3 Page header

```text
Dashboard
Review the latest jobs and strongest matches.
```

Optional action:

```text
[Run All Enabled Sources]
```

Only include this action if supported by the API contract later. Otherwise, do not invent it.

## 8.4 Summary cards

Show:

- Active Jobs
- New Jobs in Last 24 Hours
- Strong Matches
- Saved Jobs
- Not Analyzed

Each summary card should link to the relevant `/jobs` filter.

Examples:

```text
Strong Matches → /jobs?recommendation=STRONG_MATCH
Saved Jobs     → /jobs?saved=true
Not Analyzed   → /jobs?analysisStatus=PENDING,FAILED
```

## 8.5 Latest collection status

Show:

- source name;
- status;
- completion time;
- jobs created;
- jobs updated;
- error indicator when relevant.

Action:

```text
View Run Details
```

Links to:

```text
/collection-runs
```

or a run-detail view within that page.

## 8.6 Top matches

Show up to five highest-ranked non-hidden active jobs.

Use the standard job-card component.

Action:

```text
View All Jobs
```

## 8.7 Profile-not-configured state

When no profile exists:

```text
Complete your candidate profile to generate job matches.
[Create Profile]
```

Jobs and collection status may still be shown, but score-based sections must not pretend that matching exists.

## 8.8 Dashboard loading

Use skeletons for:

- summary cards;
- latest run;
- top job cards.

Do not block the complete page if one section fails.

## 8.9 Dashboard empty state

When there are no jobs:

```text
No jobs have been collected yet.
Configure a job source and run your first collection.
[Go to Sources]
```

---

# 9. Jobs List

## 9.1 Route

```text
/jobs
```

## 9.2 Purpose

Allow the user to browse, search, filter, sort, save, hide, and open jobs.

## 9.3 Page header

```text
Jobs
Review collected jobs ranked against your profile.
```

## 9.4 Tabs

Use these tabs:

```text
All
Strong Matches
Saved
Hidden
Not Analyzed
```

Tab mapping:

| Tab            | Query                                |
| -------------- | ------------------------------------ |
| All            | default non-hidden active jobs       |
| Strong Matches | `recommendation=STRONG_MATCH`        |
| Saved          | `saved=true`                         |
| Hidden         | `hidden=true`                        |
| Not Analyzed   | analysis missing, pending, or failed |

Tabs should update the URL.

## 9.5 Search

Search placeholder:

```text
Search title, company, skill, or location
```

Search should be debounced.

Recommended debounce:

```text
300–500 ms
```

Do not execute search on every keypress without debounce.

## 9.6 Filters

### Match

- minimum score;
- maximum score;
- recommendation.

### Employment

- Working Student;
- Full-Time;
- Part-Time;
- Internship;
- Contract;
- Temporary;
- Unknown.

### Workplace

- Remote;
- Hybrid;
- On-site;
- Unknown.

### Language

- German not mentioned;
- German optional;
- German preferred;
- German required.

### Location

- free-text location filter.

### Source

- configured source list.

### Date

- published from;
- published to.

### State

- saved;
- hidden;
- active;
- analysis status.

## 9.7 Filter behaviour

- filters update URL parameters;
- filters persist when opening a job and returning;
- active filters are visible as removable chips;
- provide `Clear All`;
- do not hide the current tab filter from the user.

## 9.8 Sorting

Options:

```text
Best Match
Newest Published
Newest Collected
Language Compatibility
Company A–Z
Title A–Z
```

Default:

```text
Best Match
```

When no profile exists or scores are unavailable, use:

```text
Newest Collected
```

## 9.9 Results header

Show:

```text
46 jobs
Sorted by Best Match
```

Also show active-filter count.

## 9.10 Desktop layout

Recommended:

```text
Filter sidebar | Job results
```

The filter sidebar may be sticky.

## 9.11 Mobile layout

Use:

```text
Search
[Filters] [Sort]
Job cards
```

Filters open in a drawer or full-screen sheet.

---

# 10. Job Card

## 10.1 Required content

Each job card must show:

- title;
- company;
- location;
- employment type;
- workplace type;
- publication date or collection date;
- source name;
- match score;
- recommendation;
- German-language requirement;
- up to three matched skills;
- one main concern;
- saved state;
- original-job action.

## 10.2 Suggested hierarchy

```text
[88% Strong Match]

Working Student Backend Engineer
Example GmbH

Berlin, Germany · Hybrid · Working Student
Published 6 hours ago · Greenhouse

German: Optional
Matched: Node.js · TypeScript · PostgreSQL
Concern: AWS is preferred

[View Details] [Open Original] [Save] [Hide]
```

## 10.3 Match score state

### Completed

Show score and recommendation.

### Stale

Show:

```text
88% · Recalculating
```

Use a warning or neutral indicator.

### Not analyzed

Show:

```text
Not Analyzed
```

Do not show `0%`.

### No profile

Show:

```text
Profile Required
```

## 10.4 German requirement badge

Use explicit text:

```text
German: Not Mentioned
German: Optional
German: Preferred
German: Required
```

When a level exists:

```text
German: Required · C1
```

## 10.5 Save action

Unsaved:

```text
Save
```

Saved:

```text
Saved
```

The action must be idempotent.

Use optimistic UI only if the mutation can be safely rolled back on failure.

## 10.6 Hide action

Use:

```text
Hide
```

On the Hidden tab:

```text
Unhide
```

Do not use `Skip`.

## 10.7 Card click behaviour

Clicking the card body opens the job-detail page.

Buttons inside the card must not trigger card navigation.

## 10.8 Original link

Open the original job in a new browser tab.

Use appropriate external-link accessibility text.

---

# 11. Job Details

## 11.1 Route

```text
/jobs/:id
```

## 11.2 Header

Show:

- title;
- company;
- location;
- employment type;
- workplace type;
- active/inactive state;
- publication date;
- source;
- match score and recommendation.

Primary actions:

```text
Open Original Job
Save / Saved
Hide / Unhide
```

## 11.3 Match summary

Show component scores:

- Skills
- Language
- Experience
- Role
- Employment Type
- Location
- Work Authorization

Use simple horizontal bars or labelled values.

Do not use a complex radar chart.

## 11.4 Strengths

Show evidence-based strengths.

Example:

```text
• Node.js and TypeScript are explicitly required.
• German is optional.
• Working Student matches your preferred employment type.
```

## 11.5 Concerns

Show:

```text
• AWS is preferred but not a high-priority profile skill.
• The role is hybrid in Berlin.
```

Concerns must not be hidden behind tooltips.

## 11.6 Skills

Separate:

```text
Matched Skills
Missing Required Skills
Preferred Skills
```

## 11.7 Language section

Show:

- German requirement;
- required German level;
- English requirement;
- evidence snippets;
- confidence when useful.

Example:

```text
German: Optional
English: Required

Evidence:
“Our company language is English.”
```

## 11.8 Job information

Show:

- seniority;
- minimum experience;
- education requirements;
- salary when available;
- publication and expiry dates.

## 11.9 Description

Display sanitized job-description text.

Do not render raw scraped HTML.

Use readable line length and spacing.

## 11.10 Source references

When several references exist, show:

```text
Available from:
• Company careers
• Greenhouse
• Other supported source
```

The preferred original link should be most prominent.

## 11.11 Not-analyzed state

Show:

```text
This job has not been fully analyzed yet.
You can still review the original description.
```

Do not show empty score charts.

---

# 12. Candidate Profile

## 12.1 Route

```text
/profile
```

## 12.2 Purpose

Create or update the one profile used for matching.

## 12.3 Form sections

### Basic information

- display name;
- current location;
- total years of experience.

### Target roles

Multi-value input.

Examples:

```text
Backend Engineer
Full-Stack Engineer
Working Student Software Engineer
AI Engineer
```

### Employment preferences

- employment types;
- workplace types;
- preferred locations.

### Languages

- German level;
- English level;
- German filtering preference.

### Work authorization

Single approved category.

Display a short note:

```text
Used only for job matching. This is not legal advice.
```

### Skills

Each skill row contains:

- display name;
- level;
- years of experience;
- priority;
- remove action.

Action:

```text
Add Skill
```

### Matching preferences

- minimum match score.

## 12.4 Save behaviour

Primary action:

```text
Save Profile
```

While saving:

```text
Saving…
```

On success:

```text
Profile saved. Job matches will be recalculated.
```

## 12.5 Reset behaviour

Secondary destructive action:

```text
Reset Profile
```

Confirmation dialog:

```text
Reset candidate profile?

This removes the profile and existing match results.
Collected jobs and job analyses will remain.
Matching will be disabled until a new profile is created.

[Cancel] [Reset Profile]
```

## 12.6 Validation

Show field-level errors and a summary when multiple errors exist.

Do not clear valid input after a failed submission.

## 12.7 Profile loading state

Use form skeletons.

Do not display empty inputs before the existing profile has loaded.

---

# 13. Job Sources

## 13.1 Route

```text
/sources
```

## 13.2 Purpose

Configure, enable, disable, and manually run supported job sources.

This is a personal source-management screen, not an admin panel.

## 13.3 Page header

```text
Job Sources
Configure and run the sources used to collect jobs.
[Add Source]
```

## 13.4 Source list

Display as a simple table on desktop and cards on mobile.

Columns:

- name;
- type;
- enabled state;
- schedule;
- last successful run;
- current run state;
- actions.

Actions:

```text
Run Now
Edit
Enable / Disable
```

Do not add delete unless the API contract later supports it.

## 13.5 Source status

Show:

```text
Enabled
Disabled
Running
Last run failed
Never run
```

A source can be enabled and also have a separate current run state.

## 13.6 Add/edit source form

Fields:

- name;
- source type;
- base URL;
- enabled;
- schedule;
- source-specific configuration.

Only show fields needed by the selected source type.

Do not display secret fields that are stored only in environment configuration.

## 13.7 Manual run

When the user clicks `Run Now`:

1. call the manual-run API;
2. show the created pending run;
3. disable duplicate run action while a run is pending or running;
4. provide a link to Collection Runs.

Success message:

```text
Collection run queued.
```

Conflict message:

```text
This source already has an active collection run.
```

## 13.8 No sources state

```text
No job sources are configured.
Add one supported source to begin collecting jobs.
[Add Source]
```

---

# 14. Collection Runs

## 14.1 Route

```text
/collection-runs
```

## 14.2 Purpose

Show personal operational history for job collection.

## 14.3 Run list

Columns:

- source;
- trigger type;
- status;
- jobs discovered;
- created;
- updated;
- duplicates;
- failures;
- started;
- duration.

Filters:

- source;
- status;
- trigger type.

## 14.4 Status labels

Use:

```text
Pending
Running
Completed
Partial
Failed
Cancelled
```

## 14.5 Run details

A selected run shows:

- source;
- trigger type;
- status;
- started and finished times;
- statistics;
- error summary;
- processing errors.

Error rows show:

- stage;
- error code;
- safe message;
- external job ID when available;
- source URL when available;
- retryable state.

## 14.6 Retry action

Show `Retry` only when:

- status is Failed or Partial;
- the source is enabled;
- no active source run exists.

After retry:

```text
Retry run queued.
```

## 14.7 Running state

For a running job:

- show an in-progress indicator;
- show latest available counts;
- refresh status periodically.

Recommended polling interval:

```text
5–10 seconds
```

Stop polling when the run reaches a terminal state.

## 14.8 Empty state

```text
No collection runs yet.
Run a source to view processing history here.
[Go to Sources]
```

---

# 15. Loading States

Use skeletons for:

- dashboard summary;
- job cards;
- job details;
- profile form;
- source list;
- collection-run list.

For mutation actions:

- disable repeated submission;
- show action-specific progress text;
- preserve the current page.

Examples:

```text
Saving…
Queuing…
Retrying…
```

Do not use a full-screen spinner for ordinary page data.

---

# 16. Empty States

## No profile

```text
Create your candidate profile to calculate job matches.
[Create Profile]
```

## No jobs

```text
No jobs have been collected yet.
Configure and run a source to begin.
[Go to Sources]
```

## No filtered results

```text
No jobs match the current filters.
[Clear Filters]
```

## No saved jobs

```text
No saved jobs yet.
Save a job to review it later.
```

## No hidden jobs

```text
No hidden jobs.
```

## No analyzed jobs

```text
No jobs are currently waiting for analysis.
```

---

# 17. Error States

## Page load failure

```text
We could not load this page.
[Try Again]
```

## Profile save failure

Preserve entered values and show field or form error.

## Source-run failure

```text
The collection run could not be queued.
[Try Again]
```

## Job analysis failure

```text
Analysis is unavailable for this job.
The original job information is still available.
```

## Original URL unavailable

```text
The original job link is unavailable.
```

Do not show raw technical stack traces.

---

# 18. Toast and Feedback Rules

Use toasts for short action confirmation:

```text
Job saved.
Job removed from saved.
Job hidden.
Job restored.
Profile saved.
Source updated.
Collection run queued.
```

Use inline alerts for:

- validation errors;
- profile missing;
- failed analysis;
- source configuration problems;
- collection-run failure details.

Do not use a toast as the only location for important error information.

---

# 19. Responsive Behaviour

## Desktop

- persistent sidebar;
- filter sidebar on Jobs;
- two-column job-detail layout when space allows;
- table layout for Sources and Collection Runs.

## Tablet

- collapsible navigation;
- filters in a drawer;
- job-detail sections stacked;
- horizontally scrollable data tables only when necessary.

## Mobile

- navigation drawer or compact bottom navigation;
- one-column layout;
- job cards fill available width;
- filter and sort controls open sheets;
- source and run tables become cards;
- important actions remain easy to reach.

Do not create a separate mobile application.

---

# 20. Accessibility

Target WCAG 2.2 AA.

Required:

- semantic headings;
- keyboard navigation;
- visible focus;
- labelled form controls;
- sufficient colour contrast;
- status communicated with text and colour;
- accessible error summaries;
- buttons with descriptive names;
- external links identified;
- dialogs with focus trapping;
- ESC closes non-destructive dialogs;
- loading states announced where necessary.

Score indicators must include text, not only colour or graphics.

Example:

```text
88% — Strong Match
```

---

# 21. Frontend State Rules

Use:

- TanStack Query for server state;
- React Hook Form for forms;
- URL query parameters for search, filters, sorting, tabs, and pagination;
- local component state for dialogs and drawers.

Do not store server job lists in Redux or another global store without a demonstrated need.

Do not calculate:

- match score;
- recommendation;
- German compatibility;
- duplicate status;

inside the frontend.

The API is the source of truth.

---

# 22. API Mapping

| UI                 | API                                  |
| ------------------ | ------------------------------------ |
| Dashboard summary  | `GET /dashboard/summary`             |
| Dashboard top jobs | `GET /jobs`                          |
| Jobs list          | `GET /jobs`                          |
| Job details        | `GET /jobs/{jobId}`                  |
| Save job           | `POST /jobs/{jobId}/save`            |
| Unsave job         | `DELETE /jobs/{jobId}/save`          |
| Hide job           | `POST /jobs/{jobId}/hide`            |
| Unhide job         | `DELETE /jobs/{jobId}/hide`          |
| Load profile       | `GET /profile`                       |
| Save profile       | `PUT /profile`                       |
| Reset profile      | `DELETE /profile`                    |
| Load sources       | `GET /job-sources`                   |
| Add source         | `POST /job-sources`                  |
| Edit source        | `PATCH /job-sources/{sourceId}`      |
| Run source         | `POST /job-sources/{sourceId}/run`   |
| Collection runs    | `GET /collector-runs`                |
| Run details        | `GET /collector-runs/{runId}`        |
| Retry run          | `POST /collector-runs/{runId}/retry` |

The frontend must not call undocumented endpoints.

---

# 23. Component Structure

Recommended feature-level structure:

```text
AppShell
├── SidebarNavigation
├── MobileNavigation
├── TopBar
└── PageContainer

DashboardPage
├── SummaryCardGrid
├── LatestCollectionCard
└── TopMatchesList

JobsPage
├── JobsTabs
├── JobSearch
├── JobFilters
├── JobSort
├── ActiveFilterChips
├── JobList
│   └── JobCard
└── Pagination

JobDetailPage
├── JobHeader
├── MatchSummary
├── ScoreBreakdown
├── StrengthsList
├── ConcernsList
├── LanguageRequirement
├── SkillsSection
├── JobInformation
├── JobDescription
└── SourceReferences

ProfilePage
├── BasicProfileForm
├── RolePreferences
├── EmploymentPreferences
├── LanguagePreferences
├── WorkAuthorizationField
├── SkillsEditor
└── MatchingPreferences

SourcesPage
├── SourceList
├── SourceForm
└── RunSourceAction

CollectionRunsPage
├── RunFilters
├── RunList
└── RunDetails
```

Do not create abstractions for components used only once unless they improve readability or testing.

---

# 24. UX Acceptance Criteria

## UX-AC-001 — Job review

Given a completed match, the job card must show score, recommendation, German requirement, matched skills, and main concern without opening details.

## UX-AC-002 — Saved jobs

When a job is saved, it must immediately show the Saved state and appear under the Saved tab after successful persistence.

## UX-AC-003 — Hidden jobs

When a job is hidden, it must disappear from the default list and remain available under Hidden.

## UX-AC-004 — Not analyzed

A job without completed analysis must display Not Analyzed rather than a zero score.

## UX-AC-005 — German incompatibility

A job requiring German above the profile level must show a visible concern on both the card and detail page.

## UX-AC-006 — Filter persistence

Search, filters, sorting, selected tab, and page should remain in the URL and survive page refresh.

## UX-AC-007 — Manual collection

Starting a source run must show a queued state and prevent accidental duplicate runs.

## UX-AC-008 — Profile reset

Resetting the profile must require explicit confirmation and explain that jobs remain while matches are removed.

## UX-AC-009 — Mobile use

All primary screens and actions must remain usable on a narrow mobile viewport.

## UX-AC-010 — Keyboard use

The user must be able to navigate, filter, save, hide, and submit forms using a keyboard.

---

# 25. Explicit Non-Goals

Do not add UI for:

- user registration;
- user management;
- roles;
- notifications;
- application stages;
- resume or cover-letter generation;
- browser-extension connection;
- subscription or billing;
- admin analytics;
- recruiter communication;
- auto-apply;
- complex charts.

---

# 26. Final Screen Set

```text
/dashboard
/jobs
/jobs/:id
/profile
/sources
/collection-runs
```

Within Jobs:

```text
All
Strong Matches
Saved
Hidden
Not Analyzed
```

This is the approved initial UX/UI scope.

Do not add screens or navigation items without an approved requirement.
