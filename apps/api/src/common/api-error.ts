import type { ApiErrorDetail, ApiErrorResponse } from '@job-matcher/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

export function apiError(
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
