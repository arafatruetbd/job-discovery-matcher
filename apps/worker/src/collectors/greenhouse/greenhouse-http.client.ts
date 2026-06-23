import { CollectorError } from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';

export interface GreenhouseHttpResponse {
  status: number;
  body: unknown;
}

export interface GreenhouseHttpClient {
  getJson(
    url: string,
    options: { timeoutMs: number; signal: AbortSignal },
  ): Promise<GreenhouseHttpResponse>;
}

@Injectable()
export class FetchGreenhouseHttpClient implements GreenhouseHttpClient {
  async getJson(
    url: string,
    options: { timeoutMs: number; signal: AbortSignal },
  ): Promise<GreenhouseHttpResponse> {
    const timeout = AbortSignal.timeout(options.timeoutMs);
    const signal = AbortSignal.any([options.signal, timeout]);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'JobDiscoveryMatcher/1.0 (+personal-use)',
        },
        signal,
      });

      return {
        status: response.status,
        body: await response.json(),
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new CollectorError('TIMEOUT', 'Greenhouse request timed out.', true);
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new CollectorError('TIMEOUT', 'Greenhouse request was aborted.', true);
      }
      throw error;
    }
  }
}
