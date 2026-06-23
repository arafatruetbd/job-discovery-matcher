import pg from 'pg';
import { CollectorRunsDatabaseService } from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const service = new CollectorRunsDatabaseService(databaseUrl);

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

async function createSource(name: string, enabled = true): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO job_sources (name, type, base_url, enabled, configuration)
      VALUES ($1, 'GREENHOUSE', 'https://boards.greenhouse.io/example', $2, '{"boardToken":"example"}'::jsonb)
      RETURNING id
    `,
    [name, enabled],
  );
  return result.rows[0].id;
}

async function createRun(
  sourceId: string,
  status: 'PENDING' | 'FAILED' | 'PARTIAL',
): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `
      INSERT INTO collector_runs (source_id, trigger_type, status, finished_at)
      VALUES (
        $1,
        'MANUAL',
        $2::"CollectorRunStatus",
        CASE WHEN $2::"CollectorRunStatus" IN ('FAILED', 'PARTIAL') THEN CURRENT_TIMESTAMP ELSE NULL END
      )
      RETURNING id
    `,
    [sourceId, status],
  );
  return result.rows[0].id;
}

describe('CollectorRunsDatabaseService', () => {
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

  it('worker claims exactly one PENDING run at a time', async () => {
    const firstSourceId = await createSource('First Source');
    const secondSourceId = await createSource('Second Source');
    const firstRunId = await createRun(firstSourceId, 'PENDING');
    await createRun(secondSourceId, 'PENDING');

    const claimed = await service.claimNextPendingRun();

    expect(claimed?.id).toBe(firstRunId);
    const statuses = await pool.query<{ status: string; count: string }>(
      'SELECT status, COUNT(*)::TEXT AS count FROM collector_runs GROUP BY status ORDER BY status',
    );
    expect(statuses.rows).toEqual([
      { status: 'PENDING', count: '1' },
      { status: 'RUNNING', count: '1' },
    ]);
  });

  it('two concurrent worker polls do not claim the same run', async () => {
    const sourceId = await createSource('Only Source');
    const runId = await createRun(sourceId, 'PENDING');

    const [first, second] = await Promise.all([
      service.claimNextPendingRun(),
      service.claimNextPendingRun(),
    ]);

    const claimedIds = [first?.id, second?.id].filter(Boolean);
    expect(claimedIds).toEqual([runId]);
  });

  it('retry endpoint creates a new PENDING run from FAILED or PARTIAL run', async () => {
    const failedSourceId = await createSource('Failed Source');
    const partialSourceId = await createSource('Partial Source');
    const failedRunId = await createRun(failedSourceId, 'FAILED');
    const partialRunId = await createRun(partialSourceId, 'PARTIAL');

    const failedRetry = await service.retryRun(failedRunId);
    const partialRetry = await service.retryRun(partialRunId);

    expect(failedRetry).toMatchObject({
      sourceId: failedSourceId,
      triggerType: 'RETRY',
      status: 'PENDING',
      retryOfRunId: failedRunId,
    });
    expect(partialRetry).toMatchObject({
      sourceId: partialSourceId,
      triggerType: 'RETRY',
      status: 'PENDING',
      retryOfRunId: partialRunId,
    });
  });
});
