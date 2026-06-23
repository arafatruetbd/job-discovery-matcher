import {
  ActiveCollectionRunExistsError,
  JobSourcesDatabaseService,
  SourceDisabledError,
  SourceNameExistsError,
} from '@job-matcher/database';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JobSourcesController } from './job-sources.controller.js';
import { JobSourcesService } from './job-sources.service.js';

jest.setTimeout(30000);

const validSource = {
  name: 'Example Greenhouse Board',
  type: 'GREENHOUSE',
  baseUrl: 'https://boards.greenhouse.io/example',
  enabled: true,
  schedule: '0 */6 * * *',
  configuration: { boardToken: 'example' },
};

const sourceResponse = {
  id: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
  ...validSource,
  lastSuccessfulRunAt: null,
  activeRun: null,
  createdAt: '2026-06-19T10:00:00.000Z',
  updatedAt: '2026-06-19T10:00:00.000Z',
};

describe('JobSourcesController', () => {
  async function createApp(
    database: Partial<JobSourcesDatabaseService>,
  ): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [JobSourcesController],
      providers: [
        JobSourcesService,
        {
          provide: JobSourcesDatabaseService,
          useValue: database,
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('POST /job-sources creates a source with valid config', async () => {
    const createSource = jest.fn().mockResolvedValue(sourceResponse);
    const app = await createApp({ createSource });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/job-sources')
      .send(validSource)
      .expect(201)
      .expect(sourceResponse);

    expect(createSource).toHaveBeenCalledWith(validSource);
    await app.close();
  });

  it('returns 409 SOURCE_NAME_EXISTS for duplicate source names', async () => {
    const createSource = jest.fn().mockRejectedValue(new SourceNameExistsError());
    const app = await createApp({ createSource });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/job-sources')
      .send(validSource)
      .expect(409)
      .expect((response) => {
        expect(response.body.errorCode).toBe('SOURCE_NAME_EXISTS');
      });

    await app.close();
  });

  it('POST /job-sources/:id/run on a disabled source returns 422 SOURCE_DISABLED', async () => {
    const queueManualRun = jest.fn().mockRejectedValue(new SourceDisabledError());
    const app = await createApp({ queueManualRun });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/job-sources/8c52cb13-f1d5-493c-bd9a-826dfa64ffda/run')
      .expect(422)
      .expect((response) => {
        expect(response.body.errorCode).toBe('SOURCE_DISABLED');
      });

    await app.close();
  });

  it('POST /job-sources/:id/run while a run is active returns 409 ACTIVE_COLLECTION_RUN_EXISTS', async () => {
    const queueManualRun = jest.fn().mockRejectedValue(new ActiveCollectionRunExistsError());
    const app = await createApp({ queueManualRun });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/job-sources/8c52cb13-f1d5-493c-bd9a-826dfa64ffda/run')
      .expect(409)
      .expect((response) => {
        expect(response.body.errorCode).toBe('ACTIVE_COLLECTION_RUN_EXISTS');
      });

    await app.close();
  });
});
