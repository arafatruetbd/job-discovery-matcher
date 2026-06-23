import {
  ActiveCollectionRunExistsError,
  CollectorRunNotFoundError,
  JobSourceNotFoundError,
  RunNotRetryableError,
  SourceDisabledError,
} from '@job-matcher/database';
import { HttpStatus } from '@nestjs/common';
import { apiError } from '../common/api-error.js';

export function mapCollectorRunError(error: unknown): never {
  if (error instanceof CollectorRunNotFoundError) {
    throw apiError(HttpStatus.NOT_FOUND, 'COLLECTOR_RUN_NOT_FOUND', 'Collector run not found.');
  }
  if (error instanceof JobSourceNotFoundError) {
    throw apiError(HttpStatus.NOT_FOUND, 'JOB_SOURCE_NOT_FOUND', 'Job source not found.');
  }
  if (error instanceof RunNotRetryableError) {
    throw apiError(HttpStatus.CONFLICT, 'RUN_NOT_RETRYABLE', 'Collector run cannot be retried.');
  }
  if (error instanceof ActiveCollectionRunExistsError) {
    throw apiError(
      HttpStatus.CONFLICT,
      'ACTIVE_COLLECTION_RUN_EXISTS',
      'This source already has an active collection run.',
    );
  }
  if (error instanceof SourceDisabledError) {
    throw apiError(HttpStatus.UNPROCESSABLE_ENTITY, 'SOURCE_DISABLED', 'This source is disabled.');
  }
  throw error;
}
