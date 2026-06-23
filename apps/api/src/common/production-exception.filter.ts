import type { ApiErrorResponse } from '@job-matcher/shared';
import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class ProductionExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId = ((request as any)['requestId'] as string) || 'req_unavailable';
    const timestamp = new Date().toISOString();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ApiErrorResponse = {
      errorCode: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
      requestId,
      timestamp,
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resResponse = exception.getResponse();

      if (typeof resResponse === 'object' && resResponse !== null) {
        body = {
          ...(resResponse as Record<string, unknown>),
          requestId,
          timestamp,
        } as unknown as ApiErrorResponse;
      } else {
        body = {
          errorCode: 'HTTP_ERROR',
          message: exception.message || String(resResponse),
          requestId,
          timestamp,
        };
      }
    } else {
      // Log unhandled exceptions
      console.error('[Unhandled Exception]', exception);
    }

    response.status(status).json(body);
  }
}
