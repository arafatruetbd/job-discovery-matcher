import type { DatabaseHealthService } from '@job-matcher/database';
import type { HealthResponse } from '@job-matcher/shared';
import { Controller, Get, HttpException, HttpStatus, Inject } from '@nestjs/common';
import { DATABASE_HEALTH } from './database-health.provider.js';

@Controller('health')
export class HealthController {
  constructor(
    @Inject(DATABASE_HEALTH)
    private readonly databaseHealth: Pick<DatabaseHealthService, 'check'>,
  ) {}

  @Get()
  async getHealth(): Promise<HealthResponse> {
    const database = await this.databaseHealth.check();
    const body: HealthResponse = {
      status: database.status === 'healthy' ? 'healthy' : 'unhealthy',
      database: database.status,
    };

    if (database.status === 'unavailable') {
      throw new HttpException(body, HttpStatus.SERVICE_UNAVAILABLE);
    }

    return body;
  }
}
