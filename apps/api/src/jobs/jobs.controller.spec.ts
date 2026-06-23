import { JobsDatabaseService, JobNotFoundError } from '@job-matcher/database';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JobsController } from './jobs.controller.js';
import { JobsService } from './jobs.service.js';

jest.setTimeout(30000);

describe('JobsController', () => {
  async function createApp(database: Partial<JobsDatabaseService>): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [JobsController],
      providers: [
        JobsService,
        {
          provide: JobsDatabaseService,
          useValue: database,
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('passes job list query parameters to the database service', async () => {
    const listJobs = jest.fn().mockResolvedValue({
      items: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });
    const app = await createApp({ listJobs });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .get(
        '/api/v1/jobs?recommendation=STRONG_MATCH&employmentType=WORKING_STUDENT&workplaceType=REMOTE',
      )
      .expect(200);

    expect(listJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        recommendations: ['STRONG_MATCH'],
        employmentTypes: ['WORKING_STUDENT'],
        workplaceTypes: ['REMOTE'],
      }),
    );
    await app.close();
  });

  it('maps missing jobs to JOB_NOT_FOUND', async () => {
    const getJob = jest.fn().mockRejectedValue(new JobNotFoundError());
    const app = await createApp({ getJob });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .get('/api/v1/jobs/3dfc86c8-7e77-435a-8599-41ec4c0091de')
      .expect(404)
      .expect((response) => {
        expect(response.body.errorCode).toBe('JOB_NOT_FOUND');
      });

    await app.close();
  });

  it('returns idempotent save state and no-content unsave', async () => {
    const saveJob = jest.fn().mockResolvedValue({
      jobId: '3dfc86c8-7e77-435a-8599-41ec4c0091de',
      saved: true,
      savedAt: '2026-06-19T10:30:00.000Z',
    });
    const unsaveJob = jest.fn().mockResolvedValue(undefined);
    const app = await createApp({ saveJob, unsaveJob });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .post('/api/v1/jobs/3dfc86c8-7e77-435a-8599-41ec4c0091de/save')
      .expect(200)
      .expect((response) => {
        expect(response.body.saved).toBe(true);
      });
    await request(server)
      .delete('/api/v1/jobs/3dfc86c8-7e77-435a-8599-41ec4c0091de/save')
      .expect(204);

    await app.close();
  });
});
