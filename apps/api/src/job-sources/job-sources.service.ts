import { JobSourcesDatabaseService } from '@job-matcher/database';
import type {
  CollectorRunQueuedResponse,
  JobSourceListResponse,
  JobSourceResponse,
} from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import {
  invalidSourceConfiguration,
  mapJobSourceError,
  unsupportedSourceType,
} from './job-sources.errors.js';
import {
  validateCreateSourceRequest,
  validateUpdateSourceRequest,
} from './job-sources.validation.js';

@Injectable()
export class JobSourcesService {
  constructor(private readonly database: JobSourcesDatabaseService) {}

  async listSources(): Promise<JobSourceListResponse> {
    return this.database.listSources();
  }

  async createSource(body: unknown): Promise<JobSourceResponse> {
    const validation = validateCreateSourceRequest(body);
    if (validation.unsupportedType) {
      throw unsupportedSourceType();
    }
    if (!validation.value) {
      throw invalidSourceConfiguration(validation.errors);
    }

    try {
      return await this.database.createSource(validation.value);
    } catch (error) {
      mapJobSourceError(error);
    }
  }

  async updateSource(sourceId: string, body: unknown): Promise<JobSourceResponse> {
    const validation = validateUpdateSourceRequest(body);
    if (validation.unsupportedType) {
      throw unsupportedSourceType();
    }
    if (!validation.value) {
      throw invalidSourceConfiguration(validation.errors);
    }

    try {
      return await this.database.updateSource(sourceId, validation.value);
    } catch (error) {
      mapJobSourceError(error);
    }
  }

  async queueManualRun(sourceId: string): Promise<CollectorRunQueuedResponse> {
    try {
      return await this.database.queueManualRun(sourceId);
    } catch (error) {
      mapJobSourceError(error);
    }
  }
}
