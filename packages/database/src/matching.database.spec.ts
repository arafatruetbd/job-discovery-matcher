import { calculateMatch } from '@job-matcher/shared';
import pg from 'pg';
import { JobPersistenceDatabaseService, ProfileDatabaseService } from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const jobs = new JobPersistenceDatabaseService(databaseUrl);
const profiles = new ProfileDatabaseService(databaseUrl);

async function resetDatabase(): Promise<void> {
  await pool.query(`
    TRUNCATE TABLE
      collector_run_errors,
      collector_runs,
      job_matches,
      job_analyses,
      job_source_references,
      jobs,
      companies,
      job_sources,
      profile_skills,
      candidate_profiles
    RESTART IDENTITY CASCADE
  `);
}

async function createCompletedAnalysis(): Promise<string> {
  const company = await pool.query<{ id: string }>(
    `
      INSERT INTO companies (name, normalized_name)
      VALUES ('Example GmbH', 'example gmbh')
      RETURNING id
    `,
  );
  const job = await pool.query<{ id: string }>(
    `
      INSERT INTO jobs (
        company_id,
        title,
        normalized_title,
        normalized_location,
        description_text,
        employment_type,
        workplace_type,
        content_hash,
        first_collected_at,
        last_collected_at
      )
      VALUES (
        $1,
        'Backend Engineer',
        'backend engineer',
        'berlin germany',
        'English required. TypeScript and Node.js required.',
        'FULL_TIME',
        'HYBRID',
        'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      RETURNING id
    `,
    [company.rows[0].id],
  );

  await pool.query(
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
        analyzed_at
      )
      VALUES (
        $1,
        'COMPLETED',
        ARRAY['TypeScript', 'Node.js'],
        ARRAY[]::text[],
        'NOT_MENTIONED',
        NULL,
        'REQUIRED',
        3,
        'MID',
        'FULL_TIME',
        'HYBRID',
        '[]'::jsonb,
        '[{"field":"englishRequirement","value":"REQUIRED","snippet":"English required"}]'::jsonb,
        0.9,
        'analysis-v7',
        CURRENT_TIMESTAMP
      )
    `,
    [job.rows[0].id],
  );

  return job.rows[0].id;
}

describe('matching persistence', () => {
  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await jobs.close();
    await profiles.close();
    await pool.end();
  });

  it('stores scoring, profile, and analysis versions on job_matches', async () => {
    await profiles.upsertProfile({
      displayName: 'Arafat Hossain',
      currentLocation: 'Siegen, Germany',
      totalYearsExperience: 5,
      germanLevel: 'A1',
      englishLevel: 'C1',
      workAuthorization: 'STUDENT_RESIDENCE',
      targetRoles: ['Backend Engineer'],
      preferredEmploymentTypes: ['FULL_TIME'],
      preferredLocations: ['Germany'],
      preferredWorkplaceTypes: ['HYBRID'],
      minimumMatchScore: 60,
      germanFilterPreference: 'SHOW_WITH_WARNING',
      skills: [
        {
          displayName: 'TypeScript',
          level: 'ADVANCED',
          yearsExperience: 4,
          priority: 5,
        },
        {
          displayName: 'Node.js',
          level: 'ADVANCED',
          yearsExperience: 4,
          priority: 5,
        },
      ],
    });
    const jobId = await createCompletedAnalysis();
    const input = await jobs.getMatchingInputForJob(jobId);
    expect(input).not.toBeNull();

    await jobs.upsertJobMatch(calculateMatch(input!.profile, input!.analysis));

    const match = await pool.query<{
      scoring_version: string;
      profile_version: number;
      analysis_version: string;
      is_stale: boolean;
    }>(
      `
        SELECT scoring_version, profile_version, analysis_version, is_stale
        FROM job_matches
        WHERE job_id = $1
      `,
      [jobId],
    );

    expect(match.rows[0]).toMatchObject({
      scoring_version: 'scoring-v1',
      profile_version: 1,
      analysis_version: 'analysis-v7',
      is_stale: false,
    });
  });

  it('finds completed analyzed jobs that do not have a current match row', async () => {
    await profiles.upsertProfile({
      displayName: null,
      currentLocation: null,
      totalYearsExperience: 5,
      germanLevel: 'A1',
      englishLevel: 'C1',
      workAuthorization: 'STUDENT_RESIDENCE',
      targetRoles: ['Backend Engineer'],
      preferredEmploymentTypes: ['FULL_TIME'],
      preferredLocations: ['Germany'],
      preferredWorkplaceTypes: ['HYBRID'],
      minimumMatchScore: 60,
      germanFilterPreference: 'SHOW_WITH_WARNING',
      skills: [],
    });
    const jobId = await createCompletedAnalysis();

    await expect(jobs.findNextMatchCandidateJobId()).resolves.toBe(jobId);
  });
});
