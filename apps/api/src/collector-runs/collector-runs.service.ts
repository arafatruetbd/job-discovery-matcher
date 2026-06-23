import { CollectorRunsDatabaseService, type ListCollectorRunsOptions } from '@job-matcher/database';
import type {
  CollectorRunDetailResponse,
  CollectorRunListResponse,
  CollectorRunQueuedResponse,
  CollectorRunStatus,
  CollectorTriggerType,
} from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import { mapCollectorRunError } from './collector-runs.errors.js';

@Injectable()
export class CollectorRunsService {
  constructor(private readonly database: CollectorRunsDatabaseService) {}

  async listRuns(query: Record<string, unknown>): Promise<CollectorRunListResponse> {
    return this.database.listRuns(parseQuery(query));
  }

  async getRun(runId: string): Promise<CollectorRunDetailResponse> {
    try {
      return await this.database.getRun(runId);
    } catch (error) {
      mapCollectorRunError(error);
    }
  }

  async retryRun(runId: string): Promise<CollectorRunQueuedResponse> {
    try {
      return await this.database.retryRun(runId);
    } catch (error) {
      mapCollectorRunError(error);
    }
  }
}

function parseQuery(query: Record<string, unknown>): ListCollectorRunsOptions {
  return {
    sourceId: typeof query.sourceId === 'string' ? query.sourceId : undefined,
    statuses: csv(query.status) as CollectorRunStatus[] | undefined,
    triggerTypes: csv(query.triggerType) as CollectorTriggerType[] | undefined,
    page: integer(query.page),
    pageSize: integer(query.pageSize),
  };
}

function csv(value: unknown): string[] | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function integer(value: unknown): number | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}
