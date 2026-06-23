import pg from 'pg';
import { ProfileDatabaseService } from './index';

const PROFILE_ID = '00000000-0000-0000-0000-000000000001';
const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const service = new ProfileDatabaseService(databaseUrl);

const baseProfile = {
  displayName: 'Arafat Hossain',
  currentLocation: 'Siegen, Germany',
  totalYearsExperience: 5,
  germanLevel: 'A1' as const,
  englishLevel: 'C1' as const,
  workAuthorization: 'STUDENT_RESIDENCE' as const,
  targetRoles: ['Backend Engineer'],
  preferredEmploymentTypes: ['WORKING_STUDENT' as const],
  preferredLocations: ['Germany'],
  preferredWorkplaceTypes: ['REMOTE' as const],
  minimumMatchScore: 60,
  germanFilterPreference: 'SHOW_WITH_WARNING' as const,
  skills: [
    {
      displayName: 'Node.js',
      level: 'ADVANCED' as const,
      yearsExperience: 4,
      priority: 5,
    },
  ],
};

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

async function createJobMatch(): Promise<void> {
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
        description_text,
        employment_type,
        workplace_type,
        content_hash,
        first_collected_at,
        last_collected_at
      )
      VALUES (
        $1,
        'Backend Developer',
        'backend developer',
        'Build APIs.',
        'WORKING_STUDENT',
        'REMOTE',
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      RETURNING id
    `,
    [company.rows[0].id],
  );

  await pool.query(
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
        scoring_version,
        profile_version,
        analysis_version,
        calculated_at
      )
      VALUES (
        $1,
        $2,
        80,
        'GOOD_MATCH',
        80,
        90,
        75,
        80,
        100,
        80,
        100,
        ARRAY['Node.js'],
        ARRAY[]::TEXT[],
        ARRAY['Relevant backend skill'],
        ARRAY[]::TEXT[],
        '1.0',
        1,
        '1.0',
        CURRENT_TIMESTAMP
      )
    `,
    [job.rows[0].id, PROFILE_ID],
  );
}

describe('ProfileDatabaseService', () => {
  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await service.close();
    await pool.end();
  });

  it('creates the first profile with profileVersion 1', async () => {
    const profile = await service.upsertProfile(baseProfile);

    expect(profile.profileVersion).toBe(1);
    expect(profile.targetRoles).toEqual(['Backend Engineer']);
    expect(profile.skills[0]).toMatchObject({
      displayName: 'Node.js',
      normalizedName: 'node.js',
    });
  });

  it('increments profileVersion and marks existing matches stale for matching changes', async () => {
    await service.upsertProfile(baseProfile);
    await createJobMatch();

    const profile = await service.upsertProfile({
      ...baseProfile,
      targetRoles: ['Full-Stack Engineer'],
    });

    const matches = await pool.query<{ is_stale: boolean; stale_at: Date | null }>(
      'SELECT is_stale, stale_at FROM job_matches',
    );
    expect(profile.profileVersion).toBe(2);
    expect(matches.rows[0].is_stale).toBe(true);
    expect(matches.rows[0].stale_at).toBeInstanceOf(Date);
  });

  it('does not increment profileVersion for displayName-only changes', async () => {
    await service.upsertProfile(baseProfile);

    const profile = await service.upsertProfile({
      ...baseProfile,
      displayName: 'Display Only Change',
    });

    expect(profile.profileVersion).toBe(1);
    expect(profile.displayName).toBe('Display Only Change');
  });

  it('resets the profile without deleting jobs or matches', async () => {
    await service.upsertProfile(baseProfile);
    await createJobMatch();

    await service.resetProfile();

    const counts = await pool.query<{
      profiles: string;
      skills: string;
      jobs: string;
      matches: string;
      stale_matches: string;
      stale_at_matches: string;
      detached_matches: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM candidate_profiles)::TEXT AS profiles,
        (SELECT COUNT(*) FROM profile_skills)::TEXT AS skills,
        (SELECT COUNT(*) FROM jobs)::TEXT AS jobs,
        (SELECT COUNT(*) FROM job_matches)::TEXT AS matches,
        (SELECT COUNT(*) FROM job_matches WHERE is_stale)::TEXT AS stale_matches,
        (SELECT COUNT(*) FROM job_matches WHERE stale_at IS NOT NULL)::TEXT AS stale_at_matches,
        (SELECT COUNT(*) FROM job_matches WHERE profile_id IS NULL)::TEXT AS detached_matches
    `);

    expect(counts.rows[0]).toEqual({
      profiles: '0',
      skills: '0',
      jobs: '1',
      matches: '1',
      stale_matches: '1',
      stale_at_matches: '1',
      detached_matches: '1',
    });
  });
});
