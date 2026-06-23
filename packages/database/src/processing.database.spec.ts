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

async function createSource(name: string): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, enabled, configuration)
      VALUES ($1, 'GREENHOUSE', 'https://boards.greenhouse.io/example', true, '{"boardToken":"example"}'::jsonb)
      RETURNING id
    `,
    [name],
  );
  return result.rows[0].id;
}

function job(overrides: Partial<NormalizedJob> = {}): NormalizedJob {
  return {
    sourceId: overrides.sourceId ?? '00000000-0000-0000-0000-000000000001',
    externalJobId: overrides.externalJobId ?? 'job-101',
    title: overrides.title ?? 'Backend Engineer',
    normalizedTitle: overrides.normalizedTitle ?? 'backend engineer',
    companyName: overrides.companyName ?? 'Example GmbH',
    normalizedCompanyName: overrides.normalizedCompanyName ?? 'example gmbh',
    locationText: overrides.locationText ?? 'Berlin',
    normalizedLocation: overrides.normalizedLocation ?? 'berlin',
    descriptionText: overrides.descriptionText ?? 'Build APIs.',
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

async function counts(): Promise<{ jobs: number; refs: number }> {
  const result = await pool.query<{ jobs: string; refs: string }>(
    `
      SELECT
        (SELECT COUNT(*)::TEXT FROM jobs) AS jobs,
        (SELECT COUNT(*)::TEXT FROM job_source_references) AS refs
    `,
  );
  return {
    jobs: Number(result.rows[0].jobs),
    refs: Number(result.rows[0].refs),
  };
}

describe('JobPersistenceDatabaseService processing upsert', () => {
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

  it('deduplicates by source and external ID: second run updates instead of creating', async () => {
    const sourceId = await createSource('External ID Source');
    const first = await service.upsertCollectedJob(job({ sourceId }));
    const second = await service.upsertCollectedJob(
      job({
        sourceId,
        title: 'Backend Engineer Updated',
        normalizedTitle: 'backend engineer updated',
        canonicalUrl: 'https://boards.greenhouse.io/example/jobs/101-updated',
        originalUrl: 'https://boards.greenhouse.io/example/jobs/101-updated',
        contentHash: 'b'.repeat(64),
      }),
    );

    expect(first.created).toBe(true);
    expect(second).toMatchObject({
      created: false,
      updated: true,
      duplicate: true,
      contentChanged: true,
    });
    await expect(counts()).resolves.toEqual({ jobs: 1, refs: 1 });
  });

  it('deduplicates by canonical URL when external ID is absent', async () => {
    const sourceId = await createSource('Canonical URL Source');
    await service.upsertCollectedJob(job({ sourceId, externalJobId: null }));
    const second = await service.upsertCollectedJob(
      job({
        sourceId,
        externalJobId: null,
        descriptionText: 'Changed text.',
        contentHash: 'c'.repeat(64),
      }),
    );

    expect(second.duplicate).toBe(true);
    await expect(counts()).resolves.toEqual({ jobs: 1, refs: 1 });
  });

  it('deduplicates by normalized company, title, and location while preserving both references', async () => {
    const firstSourceId = await createSource('First Source');
    const secondSourceId = await createSource('Second Source');
    await service.upsertCollectedJob(job({ sourceId: firstSourceId, externalJobId: 'first-101' }));
    const second = await service.upsertCollectedJob(
      job({
        sourceId: secondSourceId,
        externalJobId: 'second-999',
        canonicalUrl: 'https://other.example/jobs/backend-engineer',
        originalUrl: 'https://other.example/jobs/backend-engineer',
      }),
    );

    expect(second.duplicate).toBe(true);
    await expect(counts()).resolves.toEqual({ jobs: 1, refs: 2 });
  });

  it('creates a new canonical job for a different title at the same company', async () => {
    const sourceId = await createSource('Distinct Title Source');
    await service.upsertCollectedJob(job({ sourceId, externalJobId: '101' }));
    const second = await service.upsertCollectedJob(
      job({
        sourceId,
        externalJobId: '102',
        title: 'Frontend Engineer',
        normalizedTitle: 'frontend engineer',
        canonicalUrl: 'https://boards.greenhouse.io/example/jobs/102',
        originalUrl: 'https://boards.greenhouse.io/example/jobs/102',
        contentHash: 'd'.repeat(64),
      }),
    );

    expect(second.created).toBe(true);
    await expect(counts()).resolves.toEqual({ jobs: 2, refs: 2 });
  });

  it('does not mark analysis pending when the content hash is unchanged', async () => {
    const sourceId = await createSource('Unchanged Hash Source');
    const persisted = await service.upsertCollectedJob(job({ sourceId }));
    await pool.query(
      `
        UPDATE job_analyses
        SET status = 'COMPLETED',
            analyzed_at = CURRENT_TIMESTAMP,
            confidence = 1
        WHERE job_id = $1
      `,
      [persisted.jobId],
    );

    await service.upsertCollectedJob(job({ sourceId, title: 'Backend Engineer Refreshed' }));

    const status = await pool.query<{ status: string }>(
      'SELECT status FROM job_analyses WHERE job_id = $1',
      [persisted.jobId],
    );
    expect(status.rows[0].status).toBe('COMPLETED');
  });

  it('marks analysis PENDING when the content hash changes', async () => {
    const sourceId = await createSource('Changed Hash Source');
    const persisted = await service.upsertCollectedJob(job({ sourceId }));
    await pool.query("UPDATE job_analyses SET status = 'COMPLETED' WHERE job_id = $1", [
      persisted.jobId,
    ]);

    await service.upsertCollectedJob(
      job({
        sourceId,
        descriptionText: 'Build APIs and event streams.',
        contentHash: 'e'.repeat(64),
      }),
    );

    const status = await pool.query<{ status: string }>(
      'SELECT status FROM job_analyses WHERE job_id = $1',
      [persisted.jobId],
    );
    expect(status.rows[0].status).toBe('PENDING');
  });
});
