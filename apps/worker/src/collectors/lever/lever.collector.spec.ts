import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CollectorError, type CollectorContext, type JobSourceConfig } from '@job-matcher/shared';
import { LeverCollector } from './lever.collector.js';
import type { LeverHttpClient, LeverHttpResponse } from './lever-http.client.js';

const source: JobSourceConfig = {
  id: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
  name: 'Example Lever Board',
  type: 'LEVER',
  baseUrl: null,
  configuration: {
    siteId: 'example',
    companyName: 'Example GmbH',
  },
};

const logger = {
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

function createContext(overrides: Partial<CollectorContext> = {}): CollectorContext {
  return {
    collectorRunId: '99b6d0f7-6312-4ef3-bb3d-ece99788e503',
    sourceId: source.id,
    logger,
    requestTimeoutMs: 5000,
    maxRetries: 0,
    requestDelayMs: 0,
    signal: new AbortController().signal,
    ...overrides,
  };
}

function loadFixture(name: string): unknown {
  const fixturePath = resolve(__dirname, '../../../../../fixtures/collectors/lever', name);
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function createCollector(response: LeverHttpResponse): {
  collector: LeverCollector;
  httpClient: jest.Mocked<LeverHttpClient>;
} {
  const httpClient = {
    getJson: jest.fn().mockResolvedValue(response),
  };

  return {
    collector: new LeverCollector(httpClient),
    httpClient,
  };
}

describe('LeverCollector', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('returns RawJob[] from the normal Lever fixture', async () => {
    const { collector, httpClient } = createCollector({
      status: 200,
      body: loadFixture('normal-response.json'),
    });

    const jobs = await collector.collect(source, createContext());

    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      sourceId: source.id,
      externalJobId: 'lever-job-101',
      title: 'Backend Engineer',
      companyName: 'Example GmbH',
      locationText: 'Berlin, Germany',
      descriptionText:
        'Build APIs with TypeScript, Node.js, and PostgreSQL. Requirements TypeScript',
      salaryText: 'EUR 65,000 - 80,000',
      originalUrl: 'https://jobs.lever.co/example/lever-job-101',
      canonicalUrl: 'https://jobs.lever.co/example/lever-job-101',
      publishedAt: '2026-06-19T10:30:00.000Z',
    });
    expect(httpClient.getJson).toHaveBeenCalledWith(
      'https://api.lever.co/v0/postings/example?mode=json',
      expect.objectContaining({ timeoutMs: 5000 }),
    );
  });

  it('accepts jobs with missing salary, location, and description fields', async () => {
    const { collector } = createCollector({
      status: 200,
      body: loadFixture('missing-optional.json'),
    });

    const jobs = await collector.collect(source, createContext());

    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({
      externalJobId: 'lever-job-201',
      salaryText: null,
      locationText: null,
      descriptionHtml: null,
      descriptionText: null,
    });
  });

  it('returns an empty array for an empty Lever fixture', async () => {
    const { collector } = createCollector({
      status: 200,
      body: loadFixture('empty-response.json'),
    });

    await expect(collector.collect(source, createContext())).resolves.toEqual([]);
  });

  it('throws PARSE_FAILED for a malformed Lever response shape', async () => {
    const { collector } = createCollector({
      status: 200,
      body: loadFixture('malformed-response.json'),
    });

    await expect(collector.collect(source, createContext())).rejects.toMatchObject({
      code: 'PARSE_FAILED',
    });
  });

  it('classifies a 401 source response as ACCESS_DENIED', async () => {
    const { collector } = createCollector({
      status: 401,
      body: loadFixture('error-401.json'),
    });

    await expect(collector.collect(source, createContext())).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
      retryable: false,
    });
  });

  it('passes requestTimeoutMs to the mocked HTTP client and preserves timeout errors', async () => {
    const httpClient: jest.Mocked<LeverHttpClient> = {
      getJson: jest
        .fn()
        .mockRejectedValue(new CollectorError('TIMEOUT', 'Timed out in test.', true)),
    };
    const collector = new LeverCollector(httpClient);

    await expect(
      collector.collect(source, createContext({ requestTimeoutMs: 25 })),
    ).rejects.toMatchObject({
      code: 'TIMEOUT',
    });
    expect(httpClient.getJson).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ timeoutMs: 25 }),
    );
  });

  it('does not make a real HTTP request in collector tests', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const { collector } = createCollector({
      status: 200,
      body: loadFixture('normal-response.json'),
    });

    await collector.collect(source, createContext());

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
