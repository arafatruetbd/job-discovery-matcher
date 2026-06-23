import {
  loadAiConfig,
  loadDatabaseConfig,
  loadScraperConfig,
  loadSharedConfig,
  loadWorkerConfig,
} from '@job-matcher/config';
import { NestFactory } from '@nestjs/core';
import 'reflect-metadata';
import { WorkerModule } from './app.module.js';
import { StructuredLogger } from './common/structured-logger.js';

async function bootstrap(): Promise<void> {
  // Validate all environment variables on startup (fail-fast)
  loadSharedConfig();
  loadDatabaseConfig();
  loadWorkerConfig();
  loadScraperConfig();
  loadAiConfig();

  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: new StructuredLogger(),
  });
  app.enableShutdownHooks();
}

void bootstrap();
