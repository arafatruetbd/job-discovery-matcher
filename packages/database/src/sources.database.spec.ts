import pg from 'pg';
import {
  ActiveCollectionRunExistsError,
  JobSourcesDatabaseService,
  SourceDisabledError,
  SourceNameExistsError,
} from './index';

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://jobmatcher_test:jobmatcher_test@localhost:5433/jobmatcher_test';

const pool = new pg.Pool({ connectionString: databaseUrl });
const service = new JobSourcesDatabaseService(databaseUrl);

const validSource = {
  name: 'Example Greenhouse Board',
  type: 'GREENHOUSE' as const,
  baseUrl: 'https://boards.greenhouse.io/example',
  enabled: true,
  schedule: '0 */6 * * *',
  configuration: { boardToken: 'example' },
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

describe('JobSourcesDatabaseService', () => {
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

  it('POST /job-sources creates a source with valid config', async () => {
    const source = await service.createSource(validSource);

    expect(source).toMatchObject({
      name: validSource.name,
      type: 'GREENHOUSE',
      baseUrl: validSource.baseUrl,
      configuration: { boardToken: 'example' },
      enabled: true,
    });
  });

  it('duplicate source name returns 409 SOURCE_NAME_EXISTS equivalent', async () => {
    await service.createSource(validSource);

    await expect(service.createSource(validSource)).rejects.toBeInstanceOf(SourceNameExistsError);
  });

  it('does not queue a run for a disabled source', async () => {
    const source = await service.createSource({
      ...validSource,
      name: 'Disabled Source',
      enabled: false,
    });

    await expect(service.queueManualRun(source.id)).rejects.toBeInstanceOf(SourceDisabledError);
  });

  it('does not queue a second active run for a source', async () => {
    const source = await service.createSource(validSource);
    await service.queueManualRun(source.id);

    await expect(service.queueManualRun(source.id)).rejects.toBeInstanceOf(
      ActiveCollectionRunExistsError,
    );
  });
});
