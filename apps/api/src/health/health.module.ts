import { Module } from '@nestjs/common';
import { databaseHealthProvider } from './database-health.provider.js';
import { HealthController } from './health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [databaseHealthProvider],
})
export class HealthModule {}
