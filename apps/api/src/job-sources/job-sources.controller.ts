import type {
  CollectorRunQueuedResponse,
  JobSourceListResponse,
  JobSourceResponse,
} from '@job-matcher/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { JobSourcesService } from './job-sources.service.js';

@Controller('job-sources')
export class JobSourcesController {
  constructor(private readonly jobSourcesService: JobSourcesService) {}

  @Get()
  async listSources(): Promise<JobSourceListResponse> {
    return this.jobSourcesService.listSources();
  }

  @Post()
  async createSource(@Body() body: unknown): Promise<JobSourceResponse> {
    return this.jobSourcesService.createSource(body);
  }

  @Patch(':sourceId')
  async updateSource(
    @Param('sourceId') sourceId: string,
    @Body() body: unknown,
  ): Promise<JobSourceResponse> {
    return this.jobSourcesService.updateSource(sourceId, body);
  }

  @Post(':sourceId/run')
  @HttpCode(HttpStatus.ACCEPTED)
  async queueManualRun(@Param('sourceId') sourceId: string): Promise<CollectorRunQueuedResponse> {
    return this.jobSourcesService.queueManualRun(sourceId);
  }
}
