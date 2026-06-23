import type {
  JobDetailResponse,
  JobHiddenStateResponse,
  JobListResponse,
  JobSavedStateResponse,
} from '@job-matcher/shared';
import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { JobsService } from './jobs.service.js';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  async listJobs(@Query() query: Record<string, unknown>): Promise<JobListResponse> {
    return this.jobsService.listJobs(query);
  }

  @Get(':jobId')
  async getJob(@Param('jobId') jobId: string): Promise<JobDetailResponse> {
    return this.jobsService.getJob(jobId);
  }

  @Post(':jobId/save')
  @HttpCode(HttpStatus.OK)
  async saveJob(@Param('jobId') jobId: string): Promise<JobSavedStateResponse> {
    return this.jobsService.saveJob(jobId);
  }

  @Delete(':jobId/save')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unsaveJob(@Param('jobId') jobId: string): Promise<void> {
    await this.jobsService.unsaveJob(jobId);
  }

  @Post(':jobId/hide')
  @HttpCode(HttpStatus.OK)
  async hideJob(@Param('jobId') jobId: string): Promise<JobHiddenStateResponse> {
    return this.jobsService.hideJob(jobId);
  }

  @Delete(':jobId/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unhideJob(@Param('jobId') jobId: string): Promise<void> {
    await this.jobsService.unhideJob(jobId);
  }
}
