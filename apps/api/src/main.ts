import { loadApiConfig, loadDatabaseConfig, loadSharedConfig } from '@job-matcher/config';
import { NestFactory } from '@nestjs/core';
import 'reflect-metadata';
import { AppModule } from './app.module.js';
import { createCorsOptions } from './common/cors.js';
import { assignRequestId } from './common/request-id.js';
import { StructuredLogger } from './common/structured-logger.js';

async function bootstrap(): Promise<void> {
  // Validate all environment variables on startup (fail-fast)
  loadSharedConfig();
  loadDatabaseConfig();
  const apiConfig = loadApiConfig();

  const app = await NestFactory.create(AppModule, {
    logger: new StructuredLogger(),
  });

  app.use((req: any, res: any, next: () => void) => {
    assignRequestId(req, res);
    next();
  });
  app.setGlobalPrefix(apiConfig.API_PREFIX.replace(/^\//, ''));
  app.enableCors(createCorsOptions(apiConfig.WEB_ORIGIN));

  await app.listen(apiConfig.API_PORT, apiConfig.API_HOST);
}

void bootstrap();
