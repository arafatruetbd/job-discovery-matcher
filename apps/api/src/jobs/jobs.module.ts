import { JobsDatabaseService } from '@job-matcher/database';
import { Module } from '@nestjs/common';
import { JobsController } from './jobs.controller.js';
import { JobsService } from './jobs.service.js';

@Module({
  controllers: [JobsController],
  providers: [JobsService, JobsDatabaseService],
  exports: [JobsService],
})
export class JobsModule {}
