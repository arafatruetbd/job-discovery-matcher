import { DatabaseHealthService } from '@job-matcher/database';
import { Provider } from '@nestjs/common';

export const DATABASE_HEALTH = Symbol('DATABASE_HEALTH');

export const databaseHealthProvider: Provider = {
  provide: DATABASE_HEALTH,
  useFactory: () => new DatabaseHealthService(),
};
