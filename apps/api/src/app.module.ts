import { Module, type NestModule, type MiddlewareConsumer } from '@nestjs/common';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { CollectorRunsModule } from './collector-runs/collector-runs.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { HealthModule } from './health/health.module.js';
import { JobSourcesModule } from './job-sources/job-sources.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { RequestIdMiddleware } from './common/request-id.middleware.js';
import { RateLimiterGuard } from './common/rate-limiter.guard.js';
import { ProductionExceptionFilter } from './common/production-exception.filter.js';

@Module({
  imports: [
    HealthModule,
    ProfileModule,
    JobSourcesModule,
    CollectorRunsModule,
    JobsModule,
    DashboardModule,
  ],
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
