import { JobsDatabaseService, type ListJobsOptions } from '@job-matcher/database';
import type {
  AnalysisStatus,
  DashboardSummaryResponse,
  EmploymentType,
  JobDetailResponse,
  JobHiddenStateResponse,
  JobListResponse,
  JobSavedStateResponse,
  LanguageRequirement,
  WorkplaceType,
} from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import { mapJobsError } from './jobs.errors.js';

@Injectable()
export class JobsService {
  constructor(private readonly database: JobsDatabaseService) {}

  async listJobs(query: Record<string, unknown>): Promise<JobListResponse> {
    return this.database.listJobs(parseJobsQuery(query));
  }

  async getJob(jobId: string): Promise<JobDetailResponse> {
    try {
      return await this.database.getJob(jobId);
    } catch (error) {
      mapJobsError(error);
    }
  }

  async saveJob(jobId: string): Promise<JobSavedStateResponse> {
    try {
      return await this.database.saveJob(jobId);
    } catch (error) {
      mapJobsError(error);
    }
  }

  async unsaveJob(jobId: string): Promise<void> {
    try {
      await this.database.unsaveJob(jobId);
    } catch (error) {
      mapJobsError(error);
    }
  }

  async hideJob(jobId: string): Promise<JobHiddenStateResponse> {
    try {
      return await this.database.hideJob(jobId);
    } catch (error) {
      mapJobsError(error);
    }
  }

  async unhideJob(jobId: string): Promise<void> {
    try {
      await this.database.unhideJob(jobId);
    } catch (error) {
      mapJobsError(error);
    }
  }

  async getDashboardSummary(): Promise<DashboardSummaryResponse> {
    return this.database.getDashboardSummary();
  }
}

function parseJobsQuery(query: Record<string, unknown>): ListJobsOptions {
  return {
    q: stringValue(query.q),
    page: integer(query.page),
    pageSize: integer(query.pageSize),
    recommendations: csv(query.recommendation),
    minScore: integer(query.minScore),
    maxScore: integer(query.maxScore),
    sourceIds: csv(query.sourceId),
    employmentTypes: csv(query.employmentType) as EmploymentType[] | undefined,
    workplaceTypes: csv(query.workplaceType) as WorkplaceType[] | undefined,
    germanRequirements: csv(query.germanRequirement) as LanguageRequirement[] | undefined,
    location: stringValue(query.location),
    publishedFrom: stringValue(query.publishedFrom),
    publishedTo: stringValue(query.publishedTo),
    saved: booleanValue(query.saved),
    hidden: booleanValue(query.hidden),
    active: booleanValue(query.active),
    analysisStatuses: csv(query.analysisStatus) as AnalysisStatus[] | undefined,
    sort: stringValue(query.sort) as ListJobsOptions['sort'],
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

function booleanValue(value: unknown): boolean | undefined {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}
