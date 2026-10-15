import { config as loadEnvironment } from 'dotenv';
import { resolve } from 'node:path';

process.env.NODE_ENV ??= 'test';
loadEnvironment({ path: resolve(__dirname, '../../..', '.env') });
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'fatal';
// Multiple integration suites share the loopback IP; account throttling stays at
// the production default and is tested explicitly in auth.e2e-spec.ts.
process.env.AUTH_RATE_LIMIT_IP_MAX = '1000';
process.env.DATABASE_URL ??=
  'postgresql://histock:histock_local_only@localhost:5432/histock?schema=public';
process.env.REDIS_URL ??= 'redis://:histock_local_only@localhost:6379/0';
process.env.CORS_ORIGINS ??= 'http://localhost:3000';
