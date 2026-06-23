import type { DashboardSummaryResponse } from '@job-matcher/shared';
import { Controller, Get } from '@nestjs/common';
import { JobsService } from '../jobs/jobs.service.js';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly jobsService: JobsService) {}

  @Get('summary')
  async getSummary(): Promise<DashboardSummaryResponse> {
    return this.jobsService.getDashboardSummary();
  }
}
