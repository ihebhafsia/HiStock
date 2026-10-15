import { z } from 'zod';

const defaultDevelopmentJwtSecret = 'development-only-signing-key-replace-before-production';

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.string().url().startsWith('postgresql://'),
  REDIS_URL: z
    .string()
    .url()
    .refine((value) => value.startsWith('redis://') || value.startsWith('rediss://')),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  RATE_LIMIT_TTL_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_REQUESTS: z.coerce.number().int().positive().default(120),
  AUTH_JWT_SECRET: z.string().min(32).default(defaultDevelopmentJwtSecret),
  AUTH_JWT_ISSUER: z.string().url().default('https://api.histock.local'),
  AUTH_JWT_AUDIENCE: z.string().min(1).default('histock-clients'),
  AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(600),
  AUTH_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  AUTH_VERIFICATION_TTL_HOURS: z.coerce.number().int().min(1).max(72).default(24),
  AUTH_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(20),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  AUTH_RATE_LIMIT_IP_MAX: z.coerce.number().int().positive().default(20),
  AUTH_RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().positive().default(8),
  SMTP_HOST: z.string().min(1).default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().min(3).default('no-reply@histock.local'),
  APP_PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  MAIL_QUEUE_ENCRYPTION_KEY: z
    .string()
    .min(32)
    .default('development-only-mail-queue-key-replace-before-production'),
});

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(values: Record<string, unknown>): Environment {
  const environment = environmentSchema.parse(values);
  if (environment.NODE_ENV === 'production') {
    if (
      values.AUTH_JWT_SECRET === undefined ||
      values.AUTH_JWT_SECRET === defaultDevelopmentJwtSecret ||
      environment.AUTH_JWT_SECRET.startsWith('replace-with-') ||
      environment.AUTH_JWT_SECRET.startsWith('development-only-')
    ) {
      throw new Error('AUTH_JWT_SECRET must be explicitly configured in production.');
    }
    if (
      values.MAIL_QUEUE_ENCRYPTION_KEY === undefined ||
      environment.MAIL_QUEUE_ENCRYPTION_KEY.startsWith('replace-with-') ||
      environment.MAIL_QUEUE_ENCRYPTION_KEY.startsWith('development-only-')
    ) {
      throw new Error('MAIL_QUEUE_ENCRYPTION_KEY must be explicitly configured in production.');
    }
    if (!environment.APP_PUBLIC_URL.startsWith('https://') || !environment.SMTP_SECURE) {
      throw new Error('Production app URL and SMTP transport must use HTTPS/TLS.');
    }
    const databaseUrl = new URL(environment.DATABASE_URL);
    if (
      !['require', 'verify-ca', 'verify-full'].includes(
        databaseUrl.searchParams.get('sslmode') ?? '',
      )
    ) {
      throw new Error('Production PostgreSQL connections must require TLS.');
    }
    if (!environment.REDIS_URL.startsWith('rediss://')) {
      throw new Error('Production Redis connections must use TLS.');
    }
    if (
      parseCorsOrigins(environment.CORS_ORIGINS).some((origin) => !origin.startsWith('https://'))
    ) {
      throw new Error('Production CORS origins must use HTTPS.');
    }
    if (environment.SMTP_USER && !environment.SMTP_PASSWORD) {
      throw new Error('SMTP_PASSWORD is required when SMTP_USER is configured.');
    }
  }
  return environment;
}

export function parseCorsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
