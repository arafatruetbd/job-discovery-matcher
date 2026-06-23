import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DATABASE_HEALTH } from './database-health.provider.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  async function createApp(databaseStatus: 'healthy' | 'unavailable'): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: DATABASE_HEALTH,
          useValue: {
            check: jest.fn().mockResolvedValue({ status: databaseStatus }),
          },
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('returns 200 when the database is reachable', async () => {
    const app = await createApp('healthy');

    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .get('/api/v1/health')
      .expect(200)
      .expect({ status: 'healthy', database: 'healthy' });

    await app.close();
  }, 30_000);

  it('returns 503 when the database is unavailable', async () => {
    const app = await createApp('unavailable');

    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .get('/api/v1/health')
      .expect(503)
      .expect({ status: 'unhealthy', database: 'unavailable' });

    await app.close();
  }, 30_000);
});
