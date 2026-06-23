import { CollectorRunsDatabaseService } from '@job-matcher/database';
import { Module } from '@nestjs/common';
import { CollectorRunsController } from './collector-runs.controller.js';
import { CollectorRunsService } from './collector-runs.service.js';

@Module({
  controllers: [CollectorRunsController],
  providers: [CollectorRunsService, CollectorRunsDatabaseService],
})
export class CollectorRunsModule {}
