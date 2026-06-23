import type { NormalizedJob } from '@job-matcher/shared';
import pg from 'pg';
import { JobPersistenceDatabaseService } from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const service = new JobPersistenceDatabaseService(databaseUrl);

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
      INSERT INTO job_sources (name, type, base_url, enabled, configuration)
      VALUES ('Analysis Source', 'GREENHOUSE', 'https://boards.greenhouse.io/example', true, '{"boardToken":"example"}'::jsonb)
      RETURNING id
    `,
  );
  return result.rows[0].id;
}

function job(sourceId: string, overrides: Partial<NormalizedJob> = {}): NormalizedJob {
  return {
    sourceId,
    externalJobId: overrides.externalJobId ?? 'job-101',
    title: overrides.title ?? 'Backend Engineer',
    normalizedTitle: overrides.normalizedTitle ?? 'backend engineer',
    companyName: overrides.companyName ?? 'Example GmbH',
    normalizedCompanyName: overrides.normalizedCompanyName ?? 'example gmbh',
    locationText: overrides.locationText ?? 'Berlin',
    normalizedLocation: overrides.normalizedLocation ?? 'berlin',
    descriptionText: overrides.descriptionText ?? 'German C1 required. TypeScript required.',
    employmentType: overrides.employmentType ?? 'FULL_TIME',
    workplaceType: overrides.workplaceType ?? 'HYBRID',
    salaryMin: overrides.salaryMin ?? null,
    salaryMax: overrides.salaryMax ?? null,
    currency: overrides.currency ?? null,
    originalUrl: overrides.originalUrl ?? 'https://boards.greenhouse.io/example/jobs/101',
    canonicalUrl: overrides.canonicalUrl ?? 'https://boards.greenhouse.io/example/jobs/101',
    publishedAt: overrides.publishedAt ?? null,
    expiresAt: overrides.expiresAt ?? null,
    collectedAt: overrides.collectedAt ?? new Date('2026-06-21T10:00:00.000Z').toISOString(),
    contentHash: overrides.contentHash ?? 'a'.repeat(64),
    rawPayload: overrides.rawPayload ?? {},
  };
}

describe('JobPersistenceDatabaseService analysis storage', () => {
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

  it('stores completed analysis output after PROCESSING', async () => {
    const sourceId = await createSource();
    const persisted = await service.upsertCollectedJob(job(sourceId));

    await expect(service.markAnalysisProcessing(persisted.jobId)).resolves.toBe(true);
    await service.completeJobAnalysis({
      jobId: persisted.jobId,
      requiredSkills: ['TypeScript'],
      preferredSkills: ['React'],
      germanRequirement: 'REQUIRED',
      germanLevel: 'C1',
      englishRequirement: 'NOT_MENTIONED',
      minimumYearsExperience: 2,
      seniority: 'MID',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
      educationRequirements: [],
      evidence: [{ field: 'germanLevel', value: 'C1', snippet: 'German C1 required' }],
      confidence: 0.9,
      analysisSchemaVersion: 'analysis-v1',
      promptVersion: null,
      modelName: null,
      processingDurationMs: 12,
    });

    const result = await pool.query<{
      status: string;
      german_level: string;
      required_skills: string[];
    }>('SELECT status, german_level, required_skills FROM job_analyses WHERE job_id = $1', [
      persisted.jobId,
    ]);
    expect(result.rows[0]).toMatchObject({
      status: 'COMPLETED',
      german_level: 'C1',
      required_skills: ['TypeScript'],
    });
  });

  it('marks unchanged completed analysis as NOT_REQUIRED without clearing output', async () => {
    const sourceId = await createSource();
    const persisted = await service.upsertCollectedJob(job(sourceId));
    await service.markAnalysisProcessing(persisted.jobId);
    await service.completeJobAnalysis({
      jobId: persisted.jobId,
      requiredSkills: ['TypeScript'],
      preferredSkills: [],
      germanRequirement: 'REQUIRED',
      germanLevel: 'C1',
      englishRequirement: 'NOT_MENTIONED',
      minimumYearsExperience: null,
      seniority: 'UNKNOWN',
      employmentType: 'FULL_TIME',
      workplaceType: 'HYBRID',
      educationRequirements: [],
      evidence: [],
      confidence: 0.8,
      analysisSchemaVersion: 'analysis-v1',
      promptVersion: null,
      modelName: null,
      processingDurationMs: 9,
    });

    await service.markAnalysisNotRequired(persisted.jobId);

    const result = await pool.query<{ status: string; required_skills: string[] }>(
      'SELECT status, required_skills FROM job_analyses WHERE job_id = $1',
      [persisted.jobId],
    );
    expect(result.rows[0]).toEqual({ status: 'NOT_REQUIRED', required_skills: ['TypeScript'] });
  });

  it('marks changed content PENDING so analysis can rerun', async () => {
    const sourceId = await createSource();
    const persisted = await service.upsertCollectedJob(job(sourceId));
    await pool.query("UPDATE job_analyses SET status = 'COMPLETED' WHERE job_id = $1", [
      persisted.jobId,
    ]);

    await service.upsertCollectedJob(
      job(sourceId, {
        descriptionText: 'German C1 required. TypeScript and PostgreSQL required.',
        contentHash: 'b'.repeat(64),
      }),
    );

    const result = await pool.query<{ status: string }>(
      'SELECT status FROM job_analyses WHERE job_id = $1',
      [persisted.jobId],
    );
    expect(result.rows[0].status).toBe('PENDING');
  });
});
