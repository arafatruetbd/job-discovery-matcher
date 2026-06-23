import { Injectable, HttpStatus, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import { apiError } from './api-error.js';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

@Injectable()
export class RateLimiterGuard implements CanActivate {
  private readonly ipLimits = new Map<string, RateLimitRecord>();
  private readonly limit = 100;
  private readonly windowMs = 60 * 1000;

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const ip = request.ip || request.headers['x-forwarded-for'] || 'unknown';
    const clientIp = Array.isArray(ip) ? ip[0] : String(ip).split(',')[0].trim();
    const now = Date.now();

    let record = this.ipLimits.get(clientIp);
    if (!record || now > record.resetTime) {
      record = {
        count: 0,
        resetTime: now + this.windowMs,
      };
    }

    record.count += 1;
    this.ipLimits.set(clientIp, record);

    const remaining = Math.max(0, this.limit - record.count);
    const resetTimeSeconds = Math.ceil(record.resetTime / 1000);

    response.setHeader('X-RateLimit-Limit', String(this.limit));
    response.setHeader('X-RateLimit-Remaining', String(remaining));
    response.setHeader('X-RateLimit-Reset', String(resetTimeSeconds));

    if (record.count > this.limit) {
      throw apiError(
        HttpStatus.TOO_MANY_REQUESTS,
        'TOO_MANY_REQUESTS',
        'Too many requests. Please try again later.',
      );
    }

    return true;
  }
}
