import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

const PROFILE_ID = '00000000-0000-0000-0000-000000000001';
const GREENHOUSE_SOURCE_ID = '11111111-1111-4111-8111-111111111111';
const LEVER_SOURCE_ID = '22222222-2222-4222-8222-222222222222';
const ACME_COMPANY_ID = '33333333-3333-4333-8333-333333333333';
const NOVA_COMPANY_ID = '44444444-4444-4444-8444-444444444444';
const JOB_BACKEND_ID = '55555555-5555-4555-8555-555555555555';
const JOB_FULLSTACK_ID = '66666666-6666-4666-8666-666666666666';
const JOB_GERMAN_ID = '77777777-7777-4777-8777-777777777777';
const RUN_COMPLETED_ID = '88888888-8888-4888-8888-888888888888';
const RUN_PARTIAL_ID = '99999999-9999-4999-8999-999999999999';

const env = loadEnv();
const databaseUrl = resolveDatabaseUrl(env);
const pool = new pg.Pool({ connectionString: databaseUrl });

try {
  await seed();
  console.log('Demo seed data inserted.');
} finally {
  await pool.end();
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `
        INSERT INTO candidate_profiles (
          id,
          profile_version,
          display_name,
          current_location,
          total_years_experience,
          german_level,
          english_level,
          work_authorization,
          target_roles,
          preferred_employment_types,
          preferred_locations,
          preferred_workplace_types,
          minimum_match_score,
          german_filter_preference
        )
        VALUES (
          $1, 1, 'Demo Candidate', 'Berlin, Germany', 3.5, 'B1', 'C1',
          'STUDENT_RESIDENCE',
          ARRAY['Backend Developer', 'Full Stack Developer', 'Working Student Developer'],
          ARRAY['FULL_TIME', 'WORKING_STUDENT'],
          ARRAY['Berlin', 'Germany', 'Remote'],
          ARRAY['REMOTE', 'HYBRID'],
          70,
          'SHOW_WITH_WARNING'
        )
        ON CONFLICT (id) DO UPDATE SET
          profile_version = EXCLUDED.profile_version,
          display_name = EXCLUDED.display_name,
          current_location = EXCLUDED.current_location,
          total_years_experience = EXCLUDED.total_years_experience,
          german_level = EXCLUDED.german_level,
          english_level = EXCLUDED.english_level,
          work_authorization = EXCLUDED.work_authorization,
          target_roles = EXCLUDED.target_roles,
          preferred_employment_types = EXCLUDED.preferred_employment_types,
          preferred_locations = EXCLUDED.preferred_locations,
          preferred_workplace_types = EXCLUDED.preferred_workplace_types,
          minimum_match_score = EXCLUDED.minimum_match_score,
          german_filter_preference = EXCLUDED.german_filter_preference,
          updated_at = CURRENT_TIMESTAMP
      `,
      [PROFILE_ID],
    );

    await client.query('DELETE FROM profile_skills WHERE profile_id = $1', [PROFILE_ID]);
    await insertProfileSkill(client, 'TypeScript', 'ADVANCED', 3.0, 5);
    await insertProfileSkill(client, 'Node.js', 'ADVANCED', 3.0, 5);
    await insertProfileSkill(client, 'PostgreSQL', 'INTERMEDIATE', 2.0, 4);
    await insertProfileSkill(client, 'React', 'INTERMEDIATE', 2.0, 3);
    await insertProfileSkill(client, 'NestJS', 'INTERMEDIATE', 1.5, 4);

    await client.query(
      `
        INSERT INTO job_sources (
          id,
          name,
          type,
          base_url,
          enabled,
          schedule,
          configuration,
          last_successful_run_at
        )
        VALUES
          ($1, 'Demo Greenhouse Source', 'GREENHOUSE', 'https://boards.greenhouse.io/demo', true, '0 8 * * *', '{"boardToken":"demo"}'::jsonb, CURRENT_TIMESTAMP - INTERVAL '2 hours'),
          ($2, 'Demo Lever Source', 'LEVER', 'https://jobs.lever.co/demo', true, null, '{"siteId":"demo"}'::jsonb, CURRENT_TIMESTAMP - INTERVAL '1 day')
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          type = EXCLUDED.type,
          base_url = EXCLUDED.base_url,
          enabled = EXCLUDED.enabled,
          schedule = EXCLUDED.schedule,
          configuration = EXCLUDED.configuration,
          last_successful_run_at = EXCLUDED.last_successful_run_at,
          updated_at = CURRENT_TIMESTAMP
      `,
      [GREENHOUSE_SOURCE_ID, LEVER_SOURCE_ID],
    );

    await client.query(
      `
        INSERT INTO companies (id, name, normalized_name, website_url)
        VALUES
          ($1, 'Acme Cloud GmbH', 'acme cloud gmbh', 'https://example.com/acme'),
          ($2, 'Nova Mobility', 'nova mobility', 'https://example.com/nova')
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          normalized_name = EXCLUDED.normalized_name,
          website_url = EXCLUDED.website_url,
          updated_at = CURRENT_TIMESTAMP
      `,
      [ACME_COMPANY_ID, NOVA_COMPANY_ID],
    );

    await insertJob(client, {
      id: JOB_BACKEND_ID,
      companyId: ACME_COMPANY_ID,
      title: 'Backend Engineer - TypeScript',
      normalizedTitle: 'backend engineer typescript',
      location: 'Berlin, Germany',
      normalizedLocation: 'berlin germany',
      description:
        'Build NestJS APIs with TypeScript, Node.js, PostgreSQL, Docker, and pragmatic product engineering. English is the team language; German is optional.',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
      salaryMin: 62000,
      salaryMax: 78000,
      publishedOffsetDays: 3,
      savedAt: "CURRENT_TIMESTAMP - INTERVAL '1 hour'",
      hiddenAt: 'NULL',
      contentHash: 'demo-backend-v1',
    });
    await insertJob(client, {
      id: JOB_FULLSTACK_ID,
      companyId: NOVA_COMPANY_ID,
      title: 'Working Student Full Stack Developer',
      normalizedTitle: 'working student full stack developer',
      location: 'Remote, Germany',
      normalizedLocation: 'remote germany',
      description:
        'Help ship React and Node.js features for a mobility platform. PostgreSQL experience and English communication are helpful.',
      employmentType: 'WORKING_STUDENT',
      workplaceType: 'REMOTE',
      salaryMin: null,
      salaryMax: null,
      publishedOffsetDays: 1,
      savedAt: 'NULL',
      hiddenAt: 'NULL',
      contentHash: 'demo-fullstack-v1',
    });
    await insertJob(client, {
      id: JOB_GERMAN_ID,
      companyId: ACME_COMPANY_ID,
      title: 'Senior Backend Engineer - German C1',
      normalizedTitle: 'senior backend engineer german c1',
      location: 'Munich, Germany',
      normalizedLocation: 'munich germany',
      description:
        'Lead backend services with Node.js and PostgreSQL. German C1 is required for customer workshops.',
      employmentType: 'FULL_TIME',
      workplaceType: 'ONSITE',
      salaryMin: 80000,
      salaryMax: 95000,
      publishedOffsetDays: 6,
      savedAt: 'NULL',
      hiddenAt: "CURRENT_TIMESTAMP - INTERVAL '30 minutes'",
      contentHash: 'demo-german-v1',
    });

    await insertReference(
      client,
      JOB_BACKEND_ID,
      GREENHOUSE_SOURCE_ID,
      'gh-demo-backend',
      'https://example.com/jobs/backend',
    );
    await insertReference(
      client,
      JOB_FULLSTACK_ID,
      LEVER_SOURCE_ID,
      'lever-demo-fullstack',
      'https://example.com/jobs/fullstack',
    );
    await insertReference(
      client,
      JOB_GERMAN_ID,
      GREENHOUSE_SOURCE_ID,
      'gh-demo-german',
      'https://example.com/jobs/german-c1',
    );

    await insertAnalysis(client, {
      jobId: JOB_BACKEND_ID,
      requiredSkills: ['TypeScript', 'Node.js', 'PostgreSQL'],
      preferredSkills: ['NestJS', 'Docker'],
      germanRequirement: 'OPTIONAL',
      germanLevel: null,
      englishRequirement: 'REQUIRED',
      minimumYearsExperience: 3.0,
      seniority: 'MID',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
      confidence: 0.92,
      evidence: [{ field: 'skills', quote: 'NestJS APIs with TypeScript, Node.js, PostgreSQL' }],
    });
    await insertAnalysis(client, {
      jobId: JOB_FULLSTACK_ID,
      requiredSkills: ['React', 'Node.js'],
      preferredSkills: ['PostgreSQL'],
      germanRequirement: 'NOT_MENTIONED',
      germanLevel: null,
      englishRequirement: 'REQUIRED',
      minimumYearsExperience: 1.0,
      seniority: 'WORKING_STUDENT',
      employmentType: 'WORKING_STUDENT',
      workplaceType: 'REMOTE',
      confidence: 0.88,
      evidence: [{ field: 'role', quote: 'Working Student Full Stack Developer' }],
    });
    await insertAnalysis(client, {
      jobId: JOB_GERMAN_ID,
      requiredSkills: ['Node.js', 'PostgreSQL'],
      preferredSkills: ['Architecture'],
      germanRequirement: 'REQUIRED',
      germanLevel: 'C1',
      englishRequirement: 'OPTIONAL',
      minimumYearsExperience: 5.0,
      seniority: 'SENIOR',
      employmentType: 'FULL_TIME',
      workplaceType: 'ONSITE',
      confidence: 0.95,
      evidence: [{ field: 'language', quote: 'German C1 is required' }],
    });

    await insertMatch(client, {
      jobId: JOB_BACKEND_ID,
      overallScore: 88,
      recommendation: 'STRONG_MATCH',
      skillScore: 92,
      languageScore: 95,
      experienceScore: 100,
      roleScore: 90,
      employmentTypeScore: 100,
      locationScore: 80,
      workAuthorizationScore: 100,
      matchedSkills: ['TypeScript', 'Node.js', 'PostgreSQL', 'NestJS'],
      missingSkills: ['Docker'],
      strengths: ['Strong TypeScript and Node.js overlap', 'Experience meets the minimum'],
      concerns: ['Docker is preferred but not listed in the profile'],
      penalties: [],
    });
    await insertMatch(client, {
      jobId: JOB_FULLSTACK_ID,
      overallScore: 82,
      recommendation: 'GOOD_MATCH',
      skillScore: 85,
      languageScore: 100,
      experienceScore: 100,
      roleScore: 80,
      employmentTypeScore: 100,
      locationScore: 100,
      workAuthorizationScore: 100,
      matchedSkills: ['React', 'Node.js', 'PostgreSQL'],
      missingSkills: [],
      strengths: ['Remote role matches preferences', 'Working student role is preferred'],
      concerns: [],
      penalties: [],
    });
    await insertMatch(client, {
      jobId: JOB_GERMAN_ID,
      overallScore: 48,
      recommendation: 'LOW_MATCH',
      skillScore: 75,
      languageScore: 20,
      experienceScore: 45,
      roleScore: 60,
      employmentTypeScore: 100,
      locationScore: 45,
      workAuthorizationScore: 100,
      matchedSkills: ['Node.js', 'PostgreSQL'],
      missingSkills: ['Architecture'],
      strengths: ['Core backend skills overlap'],
      concerns: [
        'German C1 is required but profile German level is B1',
        'Role is senior for current experience',
      ],
      penalties: [{ type: 'GERMAN_REQUIREMENT_CAP', reason: 'Critical German mismatch' }],
    });

    await client.query(
      `
        INSERT INTO collector_runs (
          id,
          source_id,
          trigger_type,
          status,
          jobs_discovered,
          jobs_created,
          jobs_updated,
          duplicates_detected,
          jobs_skipped,
          analysis_failures,
          started_at,
          finished_at,
          heartbeat_at,
          error_summary
        )
        VALUES
          ($1, $3, 'MANUAL', 'COMPLETED', 2, 2, 0, 0, 0, 0, CURRENT_TIMESTAMP - INTERVAL '2 hours 5 minutes', CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours', null),
          ($2, $4, 'SCHEDULED', 'PARTIAL', 2, 1, 0, 0, 1, 0, CURRENT_TIMESTAMP - INTERVAL '1 day 10 minutes', CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '1 day', 'One malformed demo job was skipped.')
        ON CONFLICT (id) DO UPDATE SET
          source_id = EXCLUDED.source_id,
          trigger_type = EXCLUDED.trigger_type,
          status = EXCLUDED.status,
          jobs_discovered = EXCLUDED.jobs_discovered,
          jobs_created = EXCLUDED.jobs_created,
          jobs_updated = EXCLUDED.jobs_updated,
          duplicates_detected = EXCLUDED.duplicates_detected,
          jobs_skipped = EXCLUDED.jobs_skipped,
          analysis_failures = EXCLUDED.analysis_failures,
          started_at = EXCLUDED.started_at,
          finished_at = EXCLUDED.finished_at,
          heartbeat_at = EXCLUDED.heartbeat_at,
          error_summary = EXCLUDED.error_summary,
          updated_at = CURRENT_TIMESTAMP
      `,
      [RUN_COMPLETED_ID, RUN_PARTIAL_ID, GREENHOUSE_SOURCE_ID, LEVER_SOURCE_ID],
    );

    await client.query('DELETE FROM collector_run_errors WHERE collector_run_id = $1', [
      RUN_PARTIAL_ID,
    ]);
    await client.query(
      `
        INSERT INTO collector_run_errors (
          collector_run_id,
          stage,
          error_code,
          message,
          external_job_id,
          source_url,
          retryable,
          details
        )
        VALUES ($1, 'PARSING', 'PARSE_FAILED', 'Demo malformed job was skipped.', 'demo-bad-job', 'https://example.com/jobs/bad', true, '{"demo":true}'::jsonb)
      `,
      [RUN_PARTIAL_ID],
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function insertProfileSkill(client, displayName, level, yearsExperience, priority) {
  await client.query(
    `
      INSERT INTO profile_skills (
        profile_id,
        normalized_name,
        display_name,
        level,
        years_experience,
        priority
      )
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [PROFILE_ID, displayName.toLowerCase(), displayName, level, yearsExperience, priority],
  );
}

async function insertJob(client, job) {
  await client.query(
    `
      INSERT INTO jobs (
        id,
        company_id,
        title,
        normalized_title,
        location_text,
        normalized_location,
        description_text,
        employment_type,
        workplace_type,
        salary_min,
        salary_max,
        currency,
        published_at,
        expires_at,
        is_active,
        content_hash,
        first_collected_at,
        last_collected_at,
        saved_at,
        hidden_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
        CASE WHEN $10::numeric IS NULL THEN NULL ELSE 'EUR' END,
        CURRENT_TIMESTAMP - ($12::int * INTERVAL '1 day'),
        CURRENT_TIMESTAMP + INTERVAL '30 days',
        true,
        $13,
        CURRENT_TIMESTAMP - ($12::int * INTERVAL '1 day'),
        CURRENT_TIMESTAMP - INTERVAL '1 hour',
        ${job.savedAt},
        ${job.hiddenAt}
      )
      ON CONFLICT (id) DO UPDATE SET
        company_id = EXCLUDED.company_id,
        title = EXCLUDED.title,
        normalized_title = EXCLUDED.normalized_title,
        location_text = EXCLUDED.location_text,
        normalized_location = EXCLUDED.normalized_location,
        description_text = EXCLUDED.description_text,
        employment_type = EXCLUDED.employment_type,
        workplace_type = EXCLUDED.workplace_type,
        salary_min = EXCLUDED.salary_min,
        salary_max = EXCLUDED.salary_max,
        currency = EXCLUDED.currency,
        published_at = EXCLUDED.published_at,
        expires_at = EXCLUDED.expires_at,
        is_active = EXCLUDED.is_active,
        content_hash = EXCLUDED.content_hash,
        last_collected_at = EXCLUDED.last_collected_at,
        saved_at = EXCLUDED.saved_at,
        hidden_at = EXCLUDED.hidden_at,
        updated_at = CURRENT_TIMESTAMP
    `,
    [
      job.id,
      job.companyId,
      job.title,
      job.normalizedTitle,
      job.location,
      job.normalizedLocation,
      job.description,
      job.employmentType,
      job.workplaceType,
      job.salaryMin,
      job.salaryMax,
      job.publishedOffsetDays,
      job.contentHash,
    ],
  );
}

async function insertReference(client, jobId, sourceId, externalJobId, url) {
  await client.query(
    `
      INSERT INTO job_source_references (
        job_id,
        source_id,
        external_job_id,
        original_url,
        canonical_url,
        source_published_at,
        source_expires_at,
        first_seen_at,
        last_seen_at
      )
      VALUES ($1, $2, $3, $4, $4, CURRENT_TIMESTAMP - INTERVAL '2 days', CURRENT_TIMESTAMP + INTERVAL '30 days', CURRENT_TIMESTAMP - INTERVAL '2 days', CURRENT_TIMESTAMP - INTERVAL '1 hour')
      ON CONFLICT (source_id, canonical_url) DO UPDATE SET
        job_id = EXCLUDED.job_id,
        external_job_id = EXCLUDED.external_job_id,
        original_url = EXCLUDED.original_url,
        last_seen_at = EXCLUDED.last_seen_at,
        updated_at = CURRENT_TIMESTAMP
    `,
    [jobId, sourceId, externalJobId, url],
  );
}

async function insertAnalysis(client, analysis) {
  await client.query(
    `
      INSERT INTO job_analyses (
        job_id,
        status,
        required_skills,
        preferred_skills,
        german_requirement,
        german_level,
        english_requirement,
        minimum_years_experience,
        seniority,
        employment_type,
        workplace_type,
        education_requirements,
        evidence,
        confidence,
        analysis_schema_version,
        prompt_version,
        model_name,
        processing_duration_ms,
        analyzed_at
      )
      VALUES (
        $1, 'COMPLETED', $2, $3, $4, $5, $6, $7, $8, $9, $10,
        '[]'::jsonb, $11::jsonb, $12, 'demo-v1', null, null, 35, CURRENT_TIMESTAMP - INTERVAL '45 minutes'
      )
      ON CONFLICT (job_id) DO UPDATE SET
        status = EXCLUDED.status,
        required_skills = EXCLUDED.required_skills,
        preferred_skills = EXCLUDED.preferred_skills,
        german_requirement = EXCLUDED.german_requirement,
        german_level = EXCLUDED.german_level,
        english_requirement = EXCLUDED.english_requirement,
        minimum_years_experience = EXCLUDED.minimum_years_experience,
        seniority = EXCLUDED.seniority,
        employment_type = EXCLUDED.employment_type,
        workplace_type = EXCLUDED.workplace_type,
        education_requirements = EXCLUDED.education_requirements,
        evidence = EXCLUDED.evidence,
        confidence = EXCLUDED.confidence,
        analysis_schema_version = EXCLUDED.analysis_schema_version,
        analyzed_at = EXCLUDED.analyzed_at,
        error_code = null,
        error_message = null,
        updated_at = CURRENT_TIMESTAMP
    `,
    [
      analysis.jobId,
      analysis.requiredSkills,
      analysis.preferredSkills,
      analysis.germanRequirement,
      analysis.germanLevel,
      analysis.englishRequirement,
      analysis.minimumYearsExperience,
      analysis.seniority,
      analysis.employmentType,
      analysis.workplaceType,
      JSON.stringify(analysis.evidence),
      analysis.confidence,
    ],
  );
}

async function insertMatch(client, match) {
  await client.query(
    `
      INSERT INTO job_matches (
        job_id,
        profile_id,
        overall_score,
        recommendation,
        skill_score,
        language_score,
        experience_score,
        role_score,
        employment_type_score,
        location_score,
        work_authorization_score,
        matched_skills,
        missing_skills,
        strengths,
        concerns,
        applied_penalties,
        scoring_version,
        profile_version,
        analysis_version,
        is_stale,
        calculated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
        $12, $13, $14, $15, $16::jsonb, 'scoring-v1', 1, 'demo-v1', false, CURRENT_TIMESTAMP - INTERVAL '30 minutes'
      )
      ON CONFLICT (job_id, profile_id) DO UPDATE SET
        overall_score = EXCLUDED.overall_score,
        recommendation = EXCLUDED.recommendation,
        skill_score = EXCLUDED.skill_score,
        language_score = EXCLUDED.language_score,
        experience_score = EXCLUDED.experience_score,
        role_score = EXCLUDED.role_score,
        employment_type_score = EXCLUDED.employment_type_score,
        location_score = EXCLUDED.location_score,
        work_authorization_score = EXCLUDED.work_authorization_score,
        matched_skills = EXCLUDED.matched_skills,
        missing_skills = EXCLUDED.missing_skills,
        strengths = EXCLUDED.strengths,
        concerns = EXCLUDED.concerns,
        applied_penalties = EXCLUDED.applied_penalties,
        scoring_version = EXCLUDED.scoring_version,
        profile_version = EXCLUDED.profile_version,
        analysis_version = EXCLUDED.analysis_version,
        is_stale = false,
        stale_at = null,
        calculated_at = EXCLUDED.calculated_at,
        updated_at = CURRENT_TIMESTAMP
    `,
    [
      match.jobId,
      PROFILE_ID,
      match.overallScore,
      match.recommendation,
      match.skillScore,
      match.languageScore,
      match.experienceScore,
      match.roleScore,
      match.employmentTypeScore,
      match.locationScore,
      match.workAuthorizationScore,
      match.matchedSkills,
      match.missingSkills,
      match.strengths,
      match.concerns,
      JSON.stringify(match.penalties),
    ],
  );
}

function loadEnv() {
  const values = { ...process.env };
  const envPath = resolve(process.cwd(), '..', '..', '.env');
  try {
    const content = readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }
      const separator = trimmed.indexOf('=');
      if (separator === -1) {
        continue;
      }
      const key = trimmed.slice(0, separator).trim();
      const value = trimmed.slice(separator + 1).trim();
      values[key] ??= value;
    }
  } catch {
    // .env is optional; DATABASE_URL may be supplied directly.
  }
  return values;
}

function resolveDatabaseUrl(env) {
  if (env.DATABASE_URL && !env.DATABASE_URL.includes('@postgres:')) {
    return env.DATABASE_URL;
  }

  const user = env.POSTGRES_USER ?? 'jobmatcher';
  const password = env.POSTGRES_PASSWORD ?? 'change-me';
  const database = env.POSTGRES_DB ?? 'jobmatcher';
  const port = env.POSTGRES_PORT ?? '5432';
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@localhost:${port}/${database}`;
}
