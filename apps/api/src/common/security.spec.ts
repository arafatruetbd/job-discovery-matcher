import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  INestApplication,
  Module,
  type NestModule,
  type MiddlewareConsumer,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import request from 'supertest';
import { createCorsOptions } from './cors.js';
import { RequestIdMiddleware } from './request-id.middleware.js';
import { RateLimiterGuard } from './rate-limiter.guard.js';
import { ProductionExceptionFilter } from './production-exception.filter.js';

@Controller('test')
class DummyController {
  @Get('ok')
  getOk() {
    return { status: 'ok' };
  }

  @Get('error')
  getError() {
    throw new HttpException('Test error message', HttpStatus.BAD_REQUEST);
  }
}

@Module({
  controllers: [DummyController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimiterGuard,
    },
    {
      provide: APP_FILTER,
      useClass: ProductionExceptionFilter,
    },
  ],
})
class TestAppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

describe('Security Components', () => {
  let app: INestApplication;
  let server: any;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TestAppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    app.use((req: any, res: any, next: () => void) => {
      new RequestIdMiddleware().use(req, res, next);
    });
    app.enableCors(createCorsOptions('http://allowed-origin.com'));

    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Request ID Middleware & Exception Filter', () => {
    it('should generate a new request ID and include it in response headers', async () => {
      const res = await request(server).get('/test/ok').expect(200);

      expect(res.headers['x-request-id']).toBeDefined();
      expect(typeof res.headers['x-request-id']).toBe('string');
      expect(res.headers['x-request-id'].length).toBeGreaterThan(10);
    });

    it('should propagate client-provided request ID from request headers', async () => {
      const customId = 'client-req-id-12345';
      const res = await request(server).get('/test/ok').set('X-Request-ID', customId).expect(200);

      expect(res.headers['x-request-id']).toBe(customId);
    });

    it('should propagate request ID in error responses via ProductionExceptionFilter', async () => {
      const customId = 'client-error-req-id';
      const res = await request(server)
        .get('/test/error')
        .set('X-Request-ID', customId)
        .expect(400);

      expect(res.body).toBeDefined();
      expect(res.body.requestId).toBe(customId);
      expect(res.body.message).toBe('Test error message');
      expect(res.body.timestamp).toBeDefined();
    });
  });

  describe('CORS Restrictions', () => {
    it('should allow requests matching the configured origin', async () => {
      const res = await request(server)
        .get('/test/ok')
        .set('Origin', 'http://allowed-origin.com')
        .expect(200);

      expect(res.headers['access-control-allow-origin']).toBe('http://allowed-origin.com');
    });

    it('should reject requests from disallowed origins', async () => {
      const customId = 'cors-error-req-id';
      const res = await request(server)
        .get('/test/ok')
        .set('Origin', 'http://disallowed-origin.com')
        .set('X-Request-ID', customId)
        .expect(500);

      expect(res.body.requestId).toBe(customId);
    });
  });

  describe('Rate Limiting', () => {
    it('should return 429 Too Many Requests after 100 requests in a window', async () => {
      let isBlocked = false;

      // Send requests until we get blocked (max 110 attempts to cover any previous tests)
      for (let i = 0; i < 110; i++) {
        const res = await request(server).get('/test/ok');

        if (res.status === 429) {
          isBlocked = true;
          expect(res.headers['x-ratelimit-remaining']).toBe('0');
          expect(blockedResBodyCheck(res.body)).toBe(true);
          break;
        }

        expect(res.status).toBe(200);
        expect(res.headers['x-ratelimit-limit']).toBe('100');
        expect(res.headers['x-ratelimit-remaining']).toBeDefined();
      }

      expect(isBlocked).toBe(true);
    });
  });
});

function blockedResBodyCheck(body: any) {
  return body.errorCode === 'TOO_MANY_REQUESTS';
}
