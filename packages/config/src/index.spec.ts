import {
  loadAiConfig,
  loadApiConfig,
  loadDatabaseConfig,
  loadScraperConfig,
  loadSharedConfig,
  loadWebConfig,
} from './index.js';

describe('configuration validation', () => {
  it('loads shared config with safe defaults', () => {
    expect(loadSharedConfig({ NODE_ENV: 'test' }).APP_NAME).toBe('Job Discovery Matcher');
  });

  it('rejects missing required startup environment variables', () => {
    expect(() => loadSharedConfig({})).toThrow(/NODE_ENV: Required/);
    expect(() => loadDatabaseConfig({})).toThrow(/DATABASE_URL: Required/);
    expect(() => loadWebConfig({ NODE_ENV: 'test' })).toThrow(/NEXT_PUBLIC_API_BASE_URL: Required/);
    expect(() => loadScraperConfig({})).toThrow(/SCRAPER_USER_AGENT: Required/);
  });

  it('rejects invalid database URLs', () => {
    expect(() => loadDatabaseConfig({ DATABASE_URL: 'mysql://localhost' })).toThrow(
      /DATABASE_URL must use/,
    );
  });

  it('requires AI provider settings when AI is enabled', () => {
    expect(() => loadAiConfig({ AI_ENABLED: 'true' })).toThrow(/AI_PROVIDER is required/);
  });

  it('requires production proxy trust to be explicit', () => {
    expect(() =>
      loadApiConfig({
        NODE_ENV: 'production',
        WEB_ORIGIN: 'http://localhost:3000',
        TRUST_PROXY: 'false',
      }),
    ).toThrow(/TRUST_PROXY must be true in production/);
  });
});
