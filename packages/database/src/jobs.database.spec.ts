import pg from 'pg';
import { JobsDatabaseService } from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const jobs = new JobsDatabaseService(databaseUrl);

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

async function createSource(): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, configuration)
      VALUES ('Example Board', 'GREENHOUSE', 'https://example.com', '{}'::jsonb)
      RETURNING id
    `,
  );
  return result.rows[0].id;
}

async function createCompany(): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO companies (name, normalized_name)
      VALUES ('Example GmbH', 'example gmbh')
      RETURNING id
    `,
  );
  return result.rows[0].id;
}

async function createProfile(): Promise<void> {
  await pool.query(`
    INSERT INTO candidate_profiles (
      id,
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
      '00000000-0000-0000-0000-000000000001',
      3,
      'A1',
      'C1',
      'STUDENT_RESIDENCE',
      ARRAY['Backend Engineer'],
      ARRAY['FULL_TIME'],
      ARRAY['Berlin'],
      ARRAY['HYBRID'],
      50,
      'SHOW_WITH_WARNING'
    )
  `);
}

async function createJobFixture(
  sourceId: string,
  companyId: string,
  input: {
    title: string;
    score?: number;
    recommendation?: string;
    employmentType?: string;
    workplaceType?: string;
    analysisStatus?: string;
    saved?: boolean;
    hidden?: boolean;
    publishedAt?: string;
  },
): Promise<string> {
  const publishedAt = input.publishedAt ?? '2026-06-20T10:00:00.000Z';
  const job = await pool.query<{ id: string }>(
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
        published_at,
        first_collected_at,
        last_collected_at,
        saved_at,
        hidden_at
      )
      VALUES (
        $1,
        $2::text,
        lower($2::text),
        'Berlin, Germany',
        'berlin germany',
        'TypeScript and Node.js role.',
        $3::"EmploymentType",
        $4::"WorkplaceType",
        repeat(md5($2::text), 2),
        $5::timestamptz,
        $5::timestamptz,
        $5::timestamptz,
        CASE WHEN $6 THEN CURRENT_TIMESTAMP ELSE NULL END,
        CASE WHEN $7 THEN CURRENT_TIMESTAMP ELSE NULL END
      )
      RETURNING id
    `,
    [
      companyId,
      input.title,
      input.employmentType ?? 'FULL_TIME',
      input.workplaceType ?? 'HYBRID',
      publishedAt,
      input.saved ?? false,
      input.hidden ?? false,
    ],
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
      VALUES ($1, $2, $3, $4, $4, $5, $5)
    `,
    [
      job.rows[0].id,
      sourceId,
      input.title,
      `https://example.com/${encodeURIComponent(input.title)}`,
      publishedAt,
    ],
  );

  if (input.analysisStatus) {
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
          $2::"AnalysisStatus",
          ARRAY['TypeScript', 'Node.js'],
          ARRAY['AWS'],
          'OPTIONAL',
          NULL,
          'REQUIRED',
          2,
          'MID',
          $3::"EmploymentType",
          $4::"WorkplaceType",
          '[]'::jsonb,
          '[{"text":"English required."}]'::jsonb,
          0.9,
          'analysis-v1',
          CURRENT_TIMESTAMP
        )
      `,
      [
        job.rows[0].id,
        input.analysisStatus,
        input.employmentType ?? 'FULL_TIME',
        input.workplaceType ?? 'HYBRID',
      ],
    );
  }

  if (input.score !== undefined) {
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
          applied_penalties,
          scoring_version,
          profile_version,
          analysis_version,
          calculated_at
        )
        VALUES (
          $1,
          '00000000-0000-0000-0000-000000000001',
          $2,
          $3::"MatchRecommendation",
          $2,
          80,
          70,
          90,
          100,
          75,
          80,
          ARRAY['TypeScript', 'Node.js'],
          ARRAY['AWS'],
          ARRAY['Good backend fit.'],
          ARRAY['AWS is preferred.', 'Hybrid in Berlin.'],
          '[]'::jsonb,
          'scoring-v1',
          1,
          'analysis-v1',
          CURRENT_TIMESTAMP
        )
      `,
      [job.rows[0].id, input.score, input.recommendation ?? 'GOOD_MATCH'],
    );
  }

  return job.rows[0].id;
}

describe('jobs database service', () => {
  beforeAll(async () => {
    await pool.query('SELECT 1');
  });

  beforeEach(async () => {
    await resetDatabase();
    await createProfile();
  });

  afterAll(async () => {
    await resetDatabase();
    await jobs.close();
    await pool.end();
  });

  it('returns paginated jobs in score descending order', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    await createJobFixture(sourceId, companyId, {
      title: 'Low',
      score: 51,
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, {
      title: 'High',
      score: 92,
      recommendation: 'STRONG_MATCH',
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, {
      title: 'Mid',
      score: 75,
      analysisStatus: 'COMPLETED',
    });

    const response = await jobs.listJobs({ page: 1, pageSize: 2 });

    expect(response.items.map((item) => item.title)).toEqual(['High', 'Mid']);
    expect(response.pagination).toMatchObject({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(response.items[0].match?.mainConcern).toBe('AWS is preferred.');
  });

  it('filters by recommendation, employment type, and workplace type', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    await createJobFixture(sourceId, companyId, {
      title: 'Target',
      score: 90,
      recommendation: 'STRONG_MATCH',
      employmentType: 'WORKING_STUDENT',
      workplaceType: 'REMOTE',
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, {
      title: 'Other',
      score: 88,
      recommendation: 'STRONG_MATCH',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
      analysisStatus: 'COMPLETED',
    });

    const response = await jobs.listJobs({
      recommendations: ['STRONG_MATCH'],
      employmentTypes: ['WORKING_STUDENT'],
      workplaceTypes: ['REMOTE'],
    });

    expect(response.items.map((item) => item.title)).toEqual(['Target']);
  });

  it('uses stored analysis statuses for analysisStatus filtering', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    await createJobFixture(sourceId, companyId, { title: 'Pending', analysisStatus: 'PENDING' });
    await createJobFixture(sourceId, companyId, {
      title: 'Completed',
      analysisStatus: 'COMPLETED',
    });

    const response = await jobs.listJobs({ analysisStatuses: ['COMPLETED'] });

    expect(response.items.map((item) => item.title)).toEqual(['Completed']);
    expect(response.items[0].analysis?.status).toBe('COMPLETED');
  });

  it('filters saved and hidden jobs', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    await createJobFixture(sourceId, companyId, {
      title: 'Saved',
      saved: true,
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, {
      title: 'Hidden',
      hidden: true,
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, { title: 'Plain', analysisStatus: 'COMPLETED' });

    await expect(jobs.listJobs({ saved: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ title: 'Saved', saved: true })],
    });
    await expect(jobs.listJobs({ hidden: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ title: 'Hidden', hidden: true })],
    });
  });

  it('saves idempotently without changing the saved timestamp', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    const jobId = await createJobFixture(sourceId, companyId, {
      title: 'Save Me',
      analysisStatus: 'COMPLETED',
    });

    const first = await jobs.saveJob(jobId);
    const second = await jobs.saveJob(jobId);

    expect(second).toEqual(first);
    await expect(jobs.listJobs({ saved: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ id: jobId, saved: true })],
    });
  });

  it('hide removes a job from defaults and unhide restores it', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    const jobId = await createJobFixture(sourceId, companyId, {
      title: 'Toggle Hide',
      analysisStatus: 'COMPLETED',
    });

    await jobs.hideJob(jobId);
    await expect(jobs.listJobs()).resolves.toMatchObject({ items: [] });
    await expect(jobs.listJobs({ hidden: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ id: jobId, hidden: true })],
    });

    await jobs.unhideJob(jobId);
    await expect(jobs.listJobs()).resolves.toMatchObject({
      items: [expect.objectContaining({ id: jobId, hidden: false })],
    });
  });

  it('allows a saved job to also be hidden', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    const jobId = await createJobFixture(sourceId, companyId, {
      title: 'Both States',
      analysisStatus: 'COMPLETED',
    });

    await jobs.saveJob(jobId);
    await jobs.hideJob(jobId);

    await expect(jobs.listJobs({ saved: true, hidden: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ id: jobId, saved: true, hidden: true })],
    });
  });

  it('returns dashboard summary counts from persisted data', async () => {
    const sourceId = await createSource();
    const companyId = await createCompany();
    await createJobFixture(sourceId, companyId, {
      title: 'Strong',
      score: 90,
      recommendation: 'STRONG_MATCH',
      saved: true,
      analysisStatus: 'COMPLETED',
    });
    await createJobFixture(sourceId, companyId, {
      title: 'Hidden',
      hidden: true,
      analysisStatus: 'FAILED',
    });
    await pool.query(
      "INSERT INTO collector_runs (source_id, trigger_type, status, jobs_created, jobs_updated, finished_at) VALUES ($1, 'MANUAL', 'COMPLETED', 1, 2, CURRENT_TIMESTAMP)",
      [sourceId],
    );

    const summary = await jobs.getDashboardSummary();

    expect(summary.profileConfigured).toBe(true);
    expect(summary.counts).toMatchObject({
      activeJobs: 2,
      strongMatches: 1,
      savedJobs: 1,
      hiddenJobs: 1,
      notAnalyzedJobs: 1,
    });
    expect(summary.latestCollectionRun).toMatchObject({
      sourceName: 'Example Board',
      jobsCreated: 1,
      jobsUpdated: 2,
    });
  });
});
