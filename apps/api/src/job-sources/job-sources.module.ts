import { JobSourcesDatabaseService } from '@job-matcher/database';
import { Module } from '@nestjs/common';
import { JobSourcesController } from './job-sources.controller.js';
import { JobSourcesService } from './job-sources.service.js';

@Module({
  controllers: [JobSourcesController],
  providers: [JobSourcesService, JobSourcesDatabaseService],
})
export class JobSourcesModule {}
