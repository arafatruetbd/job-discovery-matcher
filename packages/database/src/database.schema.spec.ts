import pg from 'pg';

const EXPECTED_TABLES = [
  'candidate_profiles',
  'profile_skills',
  'job_sources',
  'companies',
  'jobs',
  'job_source_references',
  'job_analyses',
  'job_matches',
  'collector_runs',
  'collector_run_errors',
] as const;

const PROFILE_ID = '00000000-0000-0000-0000-000000000001';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });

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

async function expectConstraintViolation(
  action: () => Promise<unknown>,
  code: string,
): Promise<void> {
  await expect(action()).rejects.toMatchObject({ code });
}

async function createProfile(): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO candidate_profiles (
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
        1,
        'Test Candidate',
        'Berlin',
        2.5,
        'B1',
        'C1',
        'STUDENT_RESIDENCE',
        ARRAY['backend developer'],
        ARRAY['WORKING_STUDENT'],
        ARRAY['berlin'],
        ARRAY['HYBRID'],
        50,
        'SHOW_WITH_WARNING'
      )
      RETURNING id
    `,
  );

  return result.rows[0].id;
}

async function createSource(name = 'Greenhouse Test Source'): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, enabled, schedule, configuration)
      VALUES ($1, 'GREENHOUSE', 'https://example.com', true, '0 */6 * * *', '{}'::jsonb)
      RETURNING id
    `,
    [name],
  );

  return result.rows[0].id;
}

async function createCompany(name = 'Example GmbH'): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO companies (name, normalized_name, website_url)
      VALUES ($1, $2, 'https://example.com')
      RETURNING id
    `,
    [name, name.toLowerCase()],
  );

  return result.rows[0].id;
}

async function createJob(companyId: string): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO jobs (
        company_id,
        title,
        normalized_title,
        location_text,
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
        'Backend Developer',
        'backend developer',
        'Berlin',
        'berlin',
        'Build backend services.',
        'WORKING_STUDENT',
        'HYBRID',
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      RETURNING id
    `,
    [companyId],
  );

  return result.rows[0].id;
}

describe('Phase 1 database schema', () => {
  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await pool.end();
  });

  it('has exactly the approved application tables and required partial indexes', async () => {
    const tables = await pool.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name <> '_prisma_migrations'
      ORDER BY table_name
    `);

    expect(tables.rows.map((row) => row.table_name)).toEqual([...EXPECTED_TABLES].sort());

    const indexes = await pool.query<{ indexname: string; indexdef: string }>(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN (
          'ux_collector_runs_active_source',
          'ix_jobs_saved',
          'ix_jobs_hidden',
          'ux_source_reference_external'
        )
    `);

    const indexDefinitions = new Map(
      indexes.rows.map((row) => [row.indexname, row.indexdef.toLowerCase()]),
    );

    expect(indexDefinitions.get('ux_collector_runs_active_source')).toContain('where');
    expect(indexDefinitions.get('ux_collector_runs_active_source')).toContain('pending');
    expect(indexDefinitions.get('ux_collector_runs_active_source')).toContain('running');
    expect(indexDefinitions.get('ix_jobs_saved')).toContain('where (saved_at is not null)');
    expect(indexDefinitions.get('ix_jobs_hidden')).toContain('where (hidden_at is not null)');
    expect(indexDefinitions.get('ux_source_reference_external')).toContain(
      'where (external_job_id is not null)',
    );
  });

  it('can reset the test database between runs', async () => {
    await createProfile();

    const beforeReset = await pool.query<{ count: string }>(
      'SELECT COUNT(*) FROM candidate_profiles',
    );
    expect(beforeReset.rows[0].count).toBe('1');

    await resetDatabase();

    const afterReset = await pool.query<{ count: string }>(
      'SELECT COUNT(*) FROM candidate_profiles',
    );
    expect(afterReset.rows[0].count).toBe('0');
  });

  it('prevents duplicate profile skills for the same profile and normalized name', async () => {
    const profileId = await createProfile();

    await pool.query(
      `
        INSERT INTO profile_skills (profile_id, normalized_name, display_name, level, years_experience, priority)
        VALUES ($1, 'typescript', 'TypeScript', 'ADVANCED', 3.0, 5)
      `,
      [profileId],
    );

    await expectConstraintViolation(
      () =>
        pool.query(
          `
            INSERT INTO profile_skills (profile_id, normalized_name, display_name, level, years_experience, priority)
            VALUES ($1, 'typescript', 'Typescript', 'INTERMEDIATE', 1.0, 3)
          `,
          [profileId],
        ),
      '23505',
    );
  });

  it('prevents two active collector runs for the same source', async () => {
    const sourceId = await createSource();

    await pool.query(
      `
        INSERT INTO collector_runs (source_id, trigger_type, status)
        VALUES ($1, 'MANUAL', 'PENDING')
      `,
      [sourceId],
    );

    await expectConstraintViolation(
      () =>
        pool.query(
          `
            INSERT INTO collector_runs (source_id, trigger_type, status)
            VALUES ($1, 'SCHEDULED', 'RUNNING')
          `,
          [sourceId],
        ),
      '23505',
    );

    await pool.query(
      `
        INSERT INTO collector_runs (source_id, trigger_type, status)
        VALUES ($1, 'RETRY', 'COMPLETED')
      `,
      [sourceId],
    );
  });

  it('enforces documented CASCADE and RESTRICT deletion rules', async () => {
    const profileId = await createProfile();
    const sourceId = await createSource();
    const companyId = await createCompany();
    const jobId = await createJob(companyId);

    await pool.query(
      `
        INSERT INTO profile_skills (profile_id, normalized_name, display_name, level, years_experience, priority)
        VALUES ($1, 'nodejs', 'Node.js', 'ADVANCED', 3.0, 5)
      `,
      [profileId],
    );

    await pool.query(
      `
        INSERT INTO job_source_references (
          job_id,
          source_id,
          external_job_id,
          original_url,
          canonical_url,
          first_seen_at,
          last_seen_at
        )
        VALUES ($1, $2, 'job-1', 'https://example.com/jobs/1', 'https://example.com/jobs/1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      [jobId, sourceId],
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
          confidence,
          analysis_schema_version
        )
        VALUES ($1, 'COMPLETED', ARRAY['nodejs'], ARRAY['typescript'], 'OPTIONAL', 'B1', 'PREFERRED', 1.0, 'JUNIOR', 'WORKING_STUDENT', 'HYBRID', 0.950, '1.0')
      `,
      [jobId],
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
          ARRAY['nodejs'],
          ARRAY[]::TEXT[],
          ARRAY['Relevant backend skill'],
          ARRAY[]::TEXT[],
          '1.0',
          1,
          '1.0',
          CURRENT_TIMESTAMP
        )
      `,
      [jobId, profileId],
    );

    const run = await pool.query<{ id: string }>(
      `
        INSERT INTO collector_runs (source_id, trigger_type, status)
        VALUES ($1, 'MANUAL', 'COMPLETED')
        RETURNING id
      `,
      [sourceId],
    );

    await pool.query(
      `
        INSERT INTO collector_run_errors (collector_run_id, stage, error_code, message, retryable, details)
        VALUES ($1, 'PARSING', 'PARSE_FAILED', 'Could not parse one job', false, '{}'::jsonb)
      `,
      [run.rows[0].id],
    );

    await expectConstraintViolation(
      () => pool.query('DELETE FROM companies WHERE id = $1', [companyId]),
      '23503',
    );
    await expectConstraintViolation(
      () => pool.query('DELETE FROM job_sources WHERE id = $1', [sourceId]),
      '23503',
    );

    await pool.query('DELETE FROM candidate_profiles WHERE id = $1', [PROFILE_ID]);

    const profileChildren = await pool.query<{
      skills: string;
      matches: string;
      stale_matches: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM profile_skills)::TEXT AS skills,
        (SELECT COUNT(*) FROM job_matches)::TEXT AS matches,
        (SELECT COUNT(*) FROM job_matches WHERE profile_id IS NULL)::TEXT AS stale_matches
    `);
    expect(profileChildren.rows[0]).toEqual({ skills: '0', matches: '1', stale_matches: '1' });

    await pool.query('DELETE FROM jobs WHERE id = $1', [jobId]);

    const jobChildren = await pool.query<{ references: string; analyses: string }>(`
      SELECT
        (SELECT COUNT(*) FROM job_source_references)::TEXT AS references,
        (SELECT COUNT(*) FROM job_analyses)::TEXT AS analyses
    `);
    expect(jobChildren.rows[0]).toEqual({ references: '0', analyses: '0' });

    await pool.query('DELETE FROM collector_runs WHERE id = $1', [run.rows[0].id]);

    const errors = await pool.query<{ count: string }>('SELECT COUNT(*) FROM collector_run_errors');
    expect(errors.rows[0].count).toBe('0');
  });
});
