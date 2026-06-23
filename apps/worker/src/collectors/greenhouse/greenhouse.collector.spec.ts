import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CollectorError, type CollectorContext, type JobSourceConfig } from '@job-matcher/shared';
import { GreenhouseCollector } from './greenhouse.collector.js';
import type { GreenhouseHttpClient, GreenhouseHttpResponse } from './greenhouse-http.client.js';

const source: JobSourceConfig = {
  id: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
  name: 'Example Greenhouse Board',
  type: 'GREENHOUSE',
  baseUrl: null,
  configuration: {
    boardToken: 'example',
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
  const fixturePath = resolve(__dirname, '../../../../../fixtures/collectors/greenhouse', name);
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function createCollector(response: GreenhouseHttpResponse): {
  collector: GreenhouseCollector;
  httpClient: jest.Mocked<GreenhouseHttpClient>;
} {
  const httpClient = {
    getJson: jest.fn().mockResolvedValue(response),
  };

  return {
    collector: new GreenhouseCollector(httpClient),
    httpClient,
  };
}

describe('GreenhouseCollector', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('returns RawJob[] from the normal Greenhouse fixture', async () => {
    const { collector, httpClient } = createCollector({
      status: 200,
      body: loadFixture('normal-response.json'),
    });

    const jobs = await collector.collect(source, createContext());

    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toMatchObject({
      sourceId: source.id,
      externalJobId: '101',
      title: 'Backend Engineer',
      companyName: 'Example GmbH',
      locationText: 'Berlin, Germany',
      descriptionText: 'Build APIs with TypeScript, Node.js, and PostgreSQL.',
      salaryText: 'EUR 65,000 - 80,000',
      originalUrl: 'https://boards.greenhouse.io/example/jobs/101',
      canonicalUrl: 'https://boards.greenhouse.io/example/jobs/101',
      publishedAt: '2026-06-18T13:30:00.000Z',
    });
    expect(httpClient.getJson).toHaveBeenCalledWith(
      'https://boards-api.greenhouse.io/v1/boards/example/jobs?content=true',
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
      externalJobId: '201',
      salaryText: null,
      locationText: null,
      descriptionHtml: null,
      descriptionText: null,
    });
  });

  it('returns an empty array for an empty Greenhouse fixture', async () => {
    const { collector } = createCollector({
      status: 200,
      body: loadFixture('empty-response.json'),
    });

    await expect(collector.collect(source, createContext())).resolves.toEqual([]);
  });

  it('throws PARSE_FAILED for a malformed Greenhouse response shape', async () => {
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
    const httpClient: jest.Mocked<GreenhouseHttpClient> = {
      getJson: jest
        .fn()
        .mockRejectedValue(new CollectorError('TIMEOUT', 'Timed out in test.', true)),
    };
    const collector = new GreenhouseCollector(httpClient);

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
