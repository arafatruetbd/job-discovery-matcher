import { CollectorRunsDatabaseService, RunNotRetryableError } from '@job-matcher/database';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CollectorRunsController } from './collector-runs.controller.js';
import { CollectorRunsService } from './collector-runs.service.js';

jest.setTimeout(30000);

describe('CollectorRunsController', () => {
  async function createApp(
    database: Partial<CollectorRunsDatabaseService>,
  ): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [CollectorRunsController],
      providers: [
        CollectorRunsService,
        {
          provide: CollectorRunsDatabaseService,
          useValue: database,
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('retry endpoint creates a new PENDING run from FAILED or PARTIAL run', async () => {
    const retryRun = jest.fn().mockResolvedValue({
      runId: 'cd9cf5e3-4f5e-4f50-bbbb-9906ced9ccb2',
      sourceId: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
      triggerType: 'RETRY',
      status: 'PENDING',
      retryOfRunId: '99b6d0f7-6312-4ef3-bb3d-ece99788e503',
      createdAt: '2026-06-19T10:40:00.000Z',
    });
    const app = await createApp({ retryRun });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/collector-runs/99b6d0f7-6312-4ef3-bb3d-ece99788e503/retry')
      .expect(202)
      .expect((response) => {
        expect(response.body).toMatchObject({
          triggerType: 'RETRY',
          status: 'PENDING',
          retryOfRunId: '99b6d0f7-6312-4ef3-bb3d-ece99788e503',
        });
      });

    expect(retryRun).toHaveBeenCalledWith('99b6d0f7-6312-4ef3-bb3d-ece99788e503');
    await app.close();
  });

  it('rejects non-retryable runs', async () => {
    const retryRun = jest.fn().mockRejectedValue(new RunNotRetryableError());
    const app = await createApp({ retryRun });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/collector-runs/99b6d0f7-6312-4ef3-bb3d-ece99788e503/retry')
      .expect(409)
      .expect((response) => {
        expect(response.body.errorCode).toBe('RUN_NOT_RETRYABLE');
      });

    await app.close();
  });
});
