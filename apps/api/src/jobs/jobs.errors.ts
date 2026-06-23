import { JobNotFoundError } from '@job-matcher/database';
import { HttpStatus } from '@nestjs/common';
import { apiError } from '../common/api-error.js';

export function mapJobsError(error: unknown): never {
  if (error instanceof JobNotFoundError) {
    throw apiError(HttpStatus.NOT_FOUND, 'JOB_NOT_FOUND', 'Job not found.');
  }
  throw error;
}
