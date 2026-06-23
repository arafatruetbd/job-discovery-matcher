import { CollectorError } from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';

export interface LeverHttpResponse {
  status: number;
  body: unknown;
}

export interface LeverHttpClient {
  getJson(
    url: string,
    options: { timeoutMs: number; signal: AbortSignal },
  ): Promise<LeverHttpResponse>;
}

@Injectable()
export class FetchLeverHttpClient implements LeverHttpClient {
  async getJson(
    url: string,
    options: { timeoutMs: number; signal: AbortSignal },
  ): Promise<LeverHttpResponse> {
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

      // Parse JSON body, handle cases where response is empty or not JSON
      let body: unknown = null;
      const text = await response.text();
      if (text.trim().length > 0) {
        try {
          body = JSON.parse(text);
        } catch {
          body = { raw: text };
        }
      }

      return {
        status: response.status,
        body,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new CollectorError('TIMEOUT', 'Lever request timed out.', true);
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new CollectorError('TIMEOUT', 'Lever request was aborted.', true);
      }
      throw error;
    }
  }
}
