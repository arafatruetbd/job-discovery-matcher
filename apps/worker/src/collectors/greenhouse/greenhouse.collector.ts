import {
  CollectorError,
  type CollectorContext,
  type CollectorValidationResult,
  type JobCollector,
  type JobSourceConfig,
  type RawJob,
} from '@job-matcher/shared';
import { Inject, Injectable } from '@nestjs/common';
import { parseGreenhouseJobs } from './greenhouse.parser.js';
import {
  FetchGreenhouseHttpClient,
  type GreenhouseHttpClient,
  type GreenhouseHttpResponse,
} from './greenhouse-http.client.js';

export const GREENHOUSE_HTTP_CLIENT = Symbol('GREENHOUSE_HTTP_CLIENT');

@Injectable()
export class GreenhouseCollector implements JobCollector {
  readonly type = 'GREENHOUSE' as const;

  constructor(
    @Inject(GREENHOUSE_HTTP_CLIENT)
    private readonly httpClient: GreenhouseHttpClient,
  ) {}

  validateConfiguration(source: JobSourceConfig): CollectorValidationResult {
    const errors: string[] = [];
    const boardToken = source.configuration.boardToken;

    if (typeof boardToken !== 'string' || boardToken.trim().length === 0) {
      errors.push('configuration.boardToken is required for Greenhouse sources.');
    }
    if (source.baseUrl !== null && !isValidUrl(source.baseUrl)) {
      errors.push('baseUrl must be a valid URL when provided.');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  async collect(source: JobSourceConfig, context: CollectorContext): Promise<RawJob[]> {
    const validation = this.validateConfiguration(source);
    if (!validation.valid) {
      throw new CollectorError('INVALID_CONFIGURATION', validation.errors.join(' '), false);
    }

    const response = await this.requestWithRetries(buildGreenhouseUrl(source), context);
    if (response.status === 401 || response.status === 403) {
      throw new CollectorError('ACCESS_DENIED', `Greenhouse returned ${response.status}.`, false);
    }
    if (response.status === 429) {
      throw new CollectorError('RATE_LIMITED', 'Greenhouse rate limit was reached.', true);
    }
    if (response.status >= 500) {
      throw new CollectorError(
        'SOURCE_UNAVAILABLE',
        `Greenhouse returned ${response.status}.`,
        true,
      );
    }
    if (response.status < 200 || response.status >= 300) {
      throw new CollectorError(
        'SOURCE_UNAVAILABLE',
        `Greenhouse returned ${response.status}.`,
        false,
      );
    }

    return parseGreenhouseJobs(response.body, source);
  }

  private async requestWithRetries(
    url: string,
    context: CollectorContext,
  ): Promise<GreenhouseHttpResponse> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt <= context.maxRetries) {
      try {
        if (attempt > 0 && context.requestDelayMs > 0) {
          await delay(context.requestDelayMs * 2 ** (attempt - 1), context.signal);
        }
        const response = await this.httpClient.getJson(url, {
          timeoutMs: context.requestTimeoutMs,
          signal: context.signal,
        });
        if (isRecoverableStatus(response.status) && attempt < context.maxRetries) {
          attempt += 1;
          continue;
        }
        return response;
      } catch (error) {
        lastError = error;
        if (!isRetryable(error) || attempt >= context.maxRetries) {
          throw classifyRequestError(error);
        }
        attempt += 1;
      }
    }

    throw classifyRequestError(lastError);
  }
}

export const greenhouseHttpClientProvider = {
  provide: GREENHOUSE_HTTP_CLIENT,
  useClass: FetchGreenhouseHttpClient,
};

function buildGreenhouseUrl(source: JobSourceConfig): string {
  const baseUrl = source.baseUrl?.trim();
  if (baseUrl) {
    return withContentQuery(baseUrl);
  }

  const boardToken = String(source.configuration.boardToken).trim();
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`;
}

function withContentQuery(url: string): string {
  const parsed = new URL(url);
  if (!parsed.searchParams.has('content')) {
    parsed.searchParams.set('content', 'true');
  }
  return parsed.toString();
}

function isRetryable(error: unknown): boolean {
  return error instanceof CollectorError && error.retryable;
}

function isRecoverableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function classifyRequestError(error: unknown): Error {
  if (error instanceof CollectorError) {
    return error;
  }
  return new CollectorError('SOURCE_UNAVAILABLE', 'Greenhouse request failed.', true);
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new CollectorError('TIMEOUT', 'Greenhouse request delay was aborted.', true));
      },
      { once: true },
    );
  });
}

function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
