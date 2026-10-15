import { parseCorsOrigins, validateEnvironment } from './environment';

describe('environment configuration', () => {
  it('coerces numeric settings and applies safe defaults', () => {
    const result = validateEnvironment({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/histock?sslmode=verify-full',
      REDIS_URL: 'rediss://localhost:6379',
      PORT: '3100',
    });
    expect(result.PORT).toBe(3100);
    expect(result.RATE_LIMIT_REQUESTS).toBe(120);
    expect(result.TRUSTED_PROXY_HOPS).toBe(0);
  });

  it('rejects a non-PostgreSQL database URL', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'mysql://localhost/histock',
        REDIS_URL: 'redis://localhost:6379',
      }),
    ).toThrow();
  });

  it('normalizes comma-separated CORS origins', () => {
    expect(parseCorsOrigins('http://localhost:3000, https://admin.example.com ')).toEqual([
      'http://localhost:3000',
      'https://admin.example.com',
    ]);
  });

  it('rejects development and template secrets in production', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/histock',
        REDIS_URL: 'redis://localhost:6379',
        AUTH_JWT_SECRET: 'replace-with-at-least-32-random-secret-bytes',
        MAIL_QUEUE_ENCRYPTION_KEY: 'replace-with-a-separate-32-byte-mail-queue-key',
        APP_PUBLIC_URL: 'https://admin.example.com',
        SMTP_SECURE: 'true',
      }),
    ).toThrow('AUTH_JWT_SECRET must be explicitly configured in production.');
  });

  it('accepts explicit production secrets and trusted proxy configuration', () => {
    const result = validateEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/histock?sslmode=require',
      REDIS_URL: 'rediss://localhost:6379',
      AUTH_JWT_SECRET: 's'.repeat(64),
      MAIL_QUEUE_ENCRYPTION_KEY: 'm'.repeat(64),
      APP_PUBLIC_URL: 'https://admin.example.com',
      CORS_ORIGINS: 'https://admin.example.com',
      SMTP_SECURE: 'true',
      TRUSTED_PROXY_HOPS: '1',
    });
    expect(result.TRUSTED_PROXY_HOPS).toBe(1);
  });

  it('rejects production dependency URLs without TLS', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/histock',
        REDIS_URL: 'redis://localhost:6379',
        AUTH_JWT_SECRET: 's'.repeat(64),
        MAIL_QUEUE_ENCRYPTION_KEY: 'm'.repeat(64),
        APP_PUBLIC_URL: 'https://admin.example.com',
        CORS_ORIGINS: 'https://admin.example.com',
        SMTP_SECURE: 'true',
      }),
    ).toThrow('Production PostgreSQL connections must require TLS.');
  });
});
