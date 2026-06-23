import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export function createCorsOptions(webOrigin: string): CorsOptions {
  return {
    origin(origin, callback) {
      if (!origin || origin === webOrigin) {
        callback(null, true);
        return;
      }

      callback(new Error('Origin is not allowed by CORS'), false);
    },
  };
}
