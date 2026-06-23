import type {
  CollectorRunDetailResponse,
  CollectorRunListResponse,
  CollectorRunQueuedResponse,
} from '@job-matcher/shared';
import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { CollectorRunsService } from './collector-runs.service.js';

@Controller('collector-runs')
export class CollectorRunsController {
  constructor(private readonly collectorRunsService: CollectorRunsService) {}

  @Get()
  async listRuns(@Query() query: Record<string, unknown>): Promise<CollectorRunListResponse> {
    return this.collectorRunsService.listRuns(query);
  }

  @Get(':runId')
  async getRun(@Param('runId') runId: string): Promise<CollectorRunDetailResponse> {
    return this.collectorRunsService.getRun(runId);
  }

  @Post(':runId/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  async retryRun(@Param('runId') runId: string): Promise<CollectorRunQueuedResponse> {
    return this.collectorRunsService.retryRun(runId);
  }
}
