import {
  ActiveCollectionRunExistsError,
  JobSourceNotFoundError,
  SourceDisabledError,
  SourceNameExistsError,
} from '@job-matcher/database';
import type { ApiErrorDetail } from '@job-matcher/shared';
import { HttpStatus } from '@nestjs/common';
import { apiError } from '../common/api-error.js';

export function invalidSourceConfiguration(details: ApiErrorDetail[]) {
  return apiError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'INVALID_SOURCE_CONFIGURATION',
    'The source configuration is invalid.',
    details,
  );
}

export function unsupportedSourceType() {
  return apiError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'UNSUPPORTED_SOURCE_TYPE',
    'The requested source type is not implemented.',
  );
}

export function mapJobSourceError(error: unknown): never {
  if (error instanceof JobSourceNotFoundError) {
    throw apiError(HttpStatus.NOT_FOUND, 'JOB_SOURCE_NOT_FOUND', 'Job source not found.');
  }
  if (error instanceof SourceNameExistsError) {
    throw apiError(
      HttpStatus.CONFLICT,
      'SOURCE_NAME_EXISTS',
      'A job source with this name already exists.',
    );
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
