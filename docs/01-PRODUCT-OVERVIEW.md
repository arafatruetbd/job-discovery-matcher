# Product Overview

**Project:** Job Discovery Matcher  
**Document:** `01-PRODUCT-OVERVIEW.md`  
**Version:** 1.1  
**Status:** Approved product baseline  
**Audience:** AI coding agents and human reviewers  
**Product type:** Single-user personal web application

---

## 1. Product Summary

Job Discovery Matcher is a personal application that collects job postings from approved sources, compares them with one configurable candidate profile, and displays the most relevant jobs in a dashboard.

The application is intended for a software professional in Germany seeking:

- Working Student roles;
- Full-Time software engineering roles;
- Backend, Full-Stack, Frontend, and AI-related roles;
- English-friendly positions;
- roles compatible with the candidate's skills, experience, location, workplace preference, and German-language level.

The product reduces the time spent manually opening and reviewing unsuitable job advertisements.

---

## 2. Problem Statement

The current job-search process requires visiting several job websites and manually checking each job for:

- employment type;
- German-language requirements;
- English-language acceptance;
- technology-stack compatibility;
- experience and seniority;
- remote, hybrid, or on-site arrangement;
- location;
- publication date and activity status.

This process is repetitive and time-consuming because many jobs are unsuitable.

---

## 3. Product Goal

The product provides one workflow:

```text
collect jobs
    ↓
normalize job data
    ↓
remove duplicates
    ↓
extract job requirements
    ↓
compare each job with the candidate profile
    ↓
calculate a transparent match score
    ↓
show ranked jobs in a dashboard
```

The user should quickly understand:

- which jobs are the strongest matches;
- why a job matches;
- which requirements are missing;
- whether German is required;
- where and when the job was published;
- where to open the original advertisement.

---

## 4. Primary User

The product supports one user: the project owner.

The application does not require public registration, teams, organizations, or multiple user accounts.

The candidate profile is configurable and is never hardcoded.

Typical profile characteristics may include:

- software engineering experience;
- Node.js and TypeScript;
- React and Next.js;
- PostgreSQL;
- Docker and cloud experience;
- AI and LLM application experience;
- English proficiency;
- limited or developing German proficiency;
- preference for Germany-based, remote, or hybrid work.

---

## 5. Core Capabilities

### 5.1 Candidate Profile

The user can maintain one structured profile containing:

- target roles;
- preferred employment types;
- skills and skill levels;
- years of experience;
- German and English levels;
- preferred locations;
- workplace preferences;
- work-authorization category;
- minimum acceptable match score;
- German-language filtering preference.

### 5.2 Job Sources

The user can configure supported job sources.

The product should prioritize:

- public ATS APIs;
- structured company career pages;
- approved public job feeds;
- permitted public job-site pages.

The application must not bypass login walls, CAPTCHAs, access controls, or explicit restrictions.

### 5.3 Job Collection

The system can:

- run a source manually;
- run sources on a schedule;
- collect recent jobs;
- record each collection run;
- continue processing other sources when one source fails.

### 5.4 Job Normalization

Jobs from different sources are converted into one common structure.

Fields include, where available:

- title;
- company;
- location;
- description;
- source;
- original URL;
- external job ID;
- publication date;
- expiry date;
- employment type;
- workplace type;
- salary;
- language requirements.

### 5.5 Duplicate Detection

The application prevents duplicates when:

- the same job is collected repeatedly;
- the same source/external ID appears again;
- the canonical URL is identical;
- multiple sources publish the same role.

### 5.6 Requirement Analysis

The application extracts:

- required and preferred skills;
- German requirement and level;
- English requirement;
- seniority;
- minimum experience;
- employment type;
- workplace type;
- location requirements.

Deterministic rules are used first. AI may assist with ambiguous text.

### 5.7 Job Matching

Each analyzed job is compared with the candidate profile.

Matching considers:

- skills;
- language compatibility;
- experience;
- target role;
- employment type;
- location;
- workplace preference;
- work authorization where relevant.

The final score must be deterministic and explainable.

### 5.8 Dashboard

The dashboard supports:

- text search;
- filters;
- sorting;
- pagination;
- saved and hidden job views;
- job details;
- original source links.

Each job card should show:

- title;
- company;
- location;
- publication date;
- employment type;
- workplace type;
- source;
- match score;
- recommendation;
- German-language requirement;
- top matched skills;
- main concern.

---

## 6. Main Screens

The product requires:

```text
Dashboard
Jobs
Job Details
Candidate Profile
Job Sources
Collection Runs
```

### Dashboard

Shows:

- latest collected jobs;
- strongest matches;
- active-job count;
- saved-job count;
- latest collection result;
- quick filters.

### Jobs

Shows a searchable and filterable job list.

Recommended tabs or filters:

```text
All
Strong Matches
Saved
Hidden
Not Analyzed
```

### Job Details

Shows:

- normalized job information;
- component match scores;
- strengths;
- missing requirements;
- language requirements;
- requirement evidence;
- original job link.

### Candidate Profile

Allows editing of all matching information.

### Job Sources

Allows configuring, enabling, disabling, and manually running sources.

### Collection Runs

Shows basic collection status, statistics, and errors.

---

## 7. Match Recommendations

The application may classify jobs as:

```text
STRONG_MATCH
GOOD_MATCH
PARTIAL_MATCH
LOW_MATCH
NOT_ANALYZED
```

Exact thresholds and weights belong in the SRS or scoring configuration.

A high score must not hide a critical incompatibility.

Example:

```text
German C1 required
+
Candidate German level A1
=
clear language warning and configured recommendation cap
```

---

## 8. Product Principles

### Evidence-based

Recommendations must be supported by profile and job-description evidence.

### Transparent

The user must see why a job received its score.

### Fast to review

Important compatibility information must be visible without reading the full description.

### Human-controlled

The application recommends and ranks. The user makes the decision.

### Source-aware

The system records the source and links to the original job.

### Resilient

Failure of one source or one job must not stop the full process.

### Simple

The implementation must remain appropriate for one personal user.

---

## 9. Terminology

Use these terms consistently:

### Saved

The user bookmarked the job for later review.

### Hidden

The user removed the job from default results.

Do not use application-status terms such as `Applied`, `Interview`, or `Rejected`.

---

## 10. Out of Scope

Not included unless explicitly added later:

- public registration;
- multi-user support;
- administrator roles;
- notifications;
- email alerts;
- application tracking;
- interview tracking;
- resume tailoring;
- cover-letter generation;
- ATS resume analysis;
- browser-extension integration;
- recruiter outreach;
- auto-apply;
- billing;
- subscriptions;
- teams;
- mobile applications.

---

## 11. Success Criteria

The product is successful when:

1. at least one approved source works end-to-end;
2. repeated runs do not create duplicates;
3. jobs are normalized consistently;
4. language and skill requirements are extracted;
5. jobs receive reproducible match scores;
6. the dashboard ranks jobs by relevance;
7. the user can filter by language, role, source, job type, and score;
8. the user can save or hide jobs;
9. source failures do not break the application;
10. the full workflow runs through Docker Compose.

---

## 12. Delivery Strategy

Build one complete vertical slice first:

```text
candidate profile
    ↓
one stable source
    ↓
collection
    ↓
normalization
    ↓
deduplication
    ↓
analysis
    ↓
matching
    ↓
dashboard
```

Only after this workflow works reliably should more sources be added.

---

## 13. Final Product Boundary

Job Discovery Matcher is responsible only for:

```text
finding jobs
understanding job requirements
matching jobs with one profile
ranking jobs
showing the results
```

It is not an application-submission or career-management platform.
