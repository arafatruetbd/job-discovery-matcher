import type { ApiErrorDetail, ApiErrorResponse } from '@job-matcher/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

export function profileNotConfigured(): HttpException {
  return apiError(
    HttpStatus.NOT_FOUND,
    'PROFILE_NOT_CONFIGURED',
    'No candidate profile is configured.',
  );
}

export function invalidProfile(details: ApiErrorDetail[]): HttpException {
  return apiError(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'VALIDATION_ERROR',
    'The request contains invalid fields.',
    details,
  );
}

function apiError(
  status: HttpStatus,
  errorCode: string,
  message: string,
  details?: ApiErrorDetail[],
): HttpException {
  const body: ApiErrorResponse = {
    errorCode,
    message,
    requestId: 'req_unavailable',
    timestamp: new Date().toISOString(),
    ...(details && details.length > 0 ? { details } : {}),
  };

  return new HttpException(body, status);
}
