import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module.js';
import { DashboardController } from './dashboard.controller.js';

@Module({
  imports: [JobsModule],
  controllers: [DashboardController],
})
export class DashboardModule {}
