import { z } from 'zod';

const booleanString = z.string().transform((value, ctx) => {
  if (value === 'true') return true;
  if (value === 'false') return false;

  ctx.addIssue({
    code: z.ZodIssueCode.custom,
    message: 'Expected "true" or "false"',
  });
  return z.NEVER;
});

const numberString = z.coerce.number().int();
const optionalNumberString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  numberString.optional(),
);

const sharedSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    APP_NAME: z.string().default('Job Discovery Matcher'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    LOG_FORMAT: z.enum(['json', 'pretty']).default('pretty'),
    LOG_HTTP_REQUESTS: booleanString.default('true'),
    LOG_COLLECTED_JOB_DETAILS: booleanString.default('false'),
    LOG_AI_PAYLOADS: booleanString.default('false'),
    TZ: z.string().default('UTC'),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && value.LOG_FORMAT !== 'json') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'LOG_FORMAT must be json in production',
        path: ['LOG_FORMAT'],
      });
    }
  });

const databaseSchema = z
  .object({
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must use postgres:// or postgresql://'),
    DATABASE_POOL_MIN: numberString.min(0).default(1),
    DATABASE_POOL_MAX: numberString.min(1).default(10),
    DATABASE_STATEMENT_TIMEOUT_MS: numberString.min(1000).default(30000),
  })
  .refine((value) => value.DATABASE_POOL_MAX >= value.DATABASE_POOL_MIN, {
    message: 'DATABASE_POOL_MAX must be greater than or equal to DATABASE_POOL_MIN',
    path: ['DATABASE_POOL_MAX'],
  });

const webSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
  NEXT_PUBLIC_APP_NAME: z.string().default('Job Discovery Matcher'),
  NEXT_PUBLIC_API_BASE_URL: z.string().url(),
  NEXT_PUBLIC_DEFAULT_PAGE_SIZE: numberString.min(1).max(100).default(20),
  NEXT_PUBLIC_COLLECTION_POLL_INTERVAL_MS: numberString.min(1000).default(7000),
});

const apiSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
    API_HOST: z.string().default('0.0.0.0'),
    API_PORT: numberString.min(1).max(65535).default(3001),
    API_PREFIX: z.string().startsWith('/').default('/api/v1'),
    WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
    REQUEST_BODY_LIMIT: z.string().default('1mb'),
    TRUST_PROXY: booleanString.default('false'),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;

    if (!value.TRUST_PROXY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'TRUST_PROXY must be true in production',
        path: ['TRUST_PROXY'],
      });
    }
  });

const workerSchema = z
  .object({
    WORKER_ENABLED: booleanString.default('true'),
    WORKER_POLL_INTERVAL_MS: numberString.min(500).default(3000),
    WORKER_SOURCE_CONCURRENCY: numberString.min(1).default(2),
    WORKER_JOB_CONCURRENCY: numberString.min(1).default(5),
    WORKER_AI_CONCURRENCY: numberString.min(1).default(2),
    WORKER_HEARTBEAT_INTERVAL_MS: numberString.min(1000).default(10000),
    ABANDONED_RUN_TIMEOUT_MINUTES: numberString.min(1).default(30),
    WORKER_ABANDONED_RUN_AFTER_MS: optionalNumberString,
    WORKER_SHUTDOWN_TIMEOUT_MS: numberString.min(1000).default(30000),
    SCHEDULER_ENABLED: booleanString.default('true'),
    SCHEDULER_SCAN_INTERVAL_MS: numberString.min(500).default(60000),
    DEFAULT_COLLECTION_CRON: z.string().optional().default(''),
    COLLECTION_TIMEZONE: z.string().default('UTC'),
  })
  .transform((value) => ({
    ...value,
    WORKER_ABANDONED_RUN_AFTER_MS:
      value.WORKER_ABANDONED_RUN_AFTER_MS ?? value.ABANDONED_RUN_TIMEOUT_MINUTES * 60_000,
  }))
  .refine((value) => value.WORKER_ABANDONED_RUN_AFTER_MS > value.WORKER_HEARTBEAT_INTERVAL_MS, {
    message:
      'ABANDONED_RUN_TIMEOUT_MINUTES must resolve to a value greater than WORKER_HEARTBEAT_INTERVAL_MS',
    path: ['WORKER_ABANDONED_RUN_AFTER_MS'],
  });

const scraperSchema = z.object({
  SCRAPER_USER_AGENT: z.string().min(1),
  SCRAPER_TIMEOUT_MS: numberString.min(1000).default(30000),
  SCRAPER_MAX_RETRIES: numberString.min(0).max(10).default(3),
  SCRAPER_RETRY_BASE_DELAY_MS: numberString.min(0).default(1000),
  SCRAPER_MAX_RESPONSE_BYTES: numberString.min(1024).default(5000000),
  SCRAPER_REQUEST_DELAY_MS: numberString.min(0).default(250),
  SCRAPER_FOLLOW_REDIRECTS: booleanString.default('true'),
});

const aiSchema = z
  .object({
    AI_ENABLED: booleanString.default('false'),
    AI_PROVIDER: z.string().optional().default(''),
    AI_API_KEY: z.string().optional().default(''),
    AI_MODEL: z.string().optional().default(''),
    AI_BASE_URL: z.string().optional().default(''),
    AI_TIMEOUT_MS: numberString.min(1000).default(45000),
    AI_MAX_RETRIES: numberString.min(0).max(5).default(2),
    AI_TEMPERATURE: z.coerce.number().min(0).max(1).default(0),
    AI_MAX_OUTPUT_TOKENS: numberString.min(1).default(1500),
    AI_PROMPT_VERSION: z.string().default('1.0'),
    AI_ANALYSIS_SCHEMA_VERSION: z.string().default('1.0'),
  })
  .superRefine((value, ctx) => {
    if (!value.AI_ENABLED) return;

    for (const key of ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL'] as const) {
      if (!value[key]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${key} is required when AI_ENABLED=true`,
          path: [key],
        });
      }
    }
  });

const postgresContainerSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).optional(),
    POSTGRES_DB: z.string().min(1),
    POSTGRES_USER: z.string().min(1),
    POSTGRES_PASSWORD: z.string().min(1),
    POSTGRES_PORT: optionalNumberString,
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && value.POSTGRES_PASSWORD === 'change-me') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'POSTGRES_PASSWORD must not use the development default in production',
        path: ['POSTGRES_PASSWORD'],
      });
    }
  });

function parseConfig<T>(
  schema: { safeParse: (data: unknown) => z.SafeParseReturnType<unknown, T> },
  env: NodeJS.ProcessEnv,
): T {
  const result = schema.safeParse(env);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Configuration error:\n${details.join('\n')}`);
}

export type SharedConfig = z.infer<typeof sharedSchema>;
export type DatabaseConfig = z.infer<typeof databaseSchema>;
export type WebConfig = z.infer<typeof webSchema>;
export type ApiConfig = z.infer<typeof apiSchema>;
export type WorkerConfig = z.infer<typeof workerSchema>;
export type ScraperConfig = z.infer<typeof scraperSchema>;
export type AiConfig = z.infer<typeof aiSchema>;
export type PostgresContainerConfig = z.infer<typeof postgresContainerSchema>;

export const loadSharedConfig = (env = process.env): SharedConfig => parseConfig(sharedSchema, env);
export const loadDatabaseConfig = (env = process.env): DatabaseConfig =>
  parseConfig(databaseSchema, env);
export const loadWebConfig = (env = process.env): WebConfig => parseConfig(webSchema, env);
export const loadApiConfig = (env = process.env): ApiConfig => parseConfig(apiSchema, env);
export const loadWorkerConfig = (env = process.env): WorkerConfig => parseConfig(workerSchema, env);
export const loadScraperConfig = (env = process.env): ScraperConfig =>
  parseConfig(scraperSchema, env);
export const loadAiConfig = (env = process.env): AiConfig => parseConfig(aiSchema, env);
export const loadPostgresContainerConfig = (env = process.env): PostgresContainerConfig =>
  parseConfig(postgresContainerSchema, env);
