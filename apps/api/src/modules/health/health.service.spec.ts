import { ServiceUnavailableException } from '@nestjs/common';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { RedisService } from '../../infrastructure/redis/redis.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  const prisma = { ping: jest.fn<Promise<void>, []>() };
  const redis = { ping: jest.fn<Promise<void>, []>() };
  const service = new HealthService(
    prisma as unknown as PrismaService,
    redis as unknown as RedisService,
  );

  beforeEach(() => jest.resetAllMocks());

  it('reports readiness when PostgreSQL and Redis respond', async () => {
    prisma.ping.mockResolvedValue();
    redis.ping.mockResolvedValue();
    await expect(service.ready()).resolves.toMatchObject({
      status: 'ok',
      service: 'histock-api',
      version: '1',
      dependencies: { database: 'up', redis: 'up' },
    });
  });

  it('fails readiness when a required dependency is down', async () => {
    prisma.ping.mockRejectedValue(new Error('database unavailable'));
    redis.ping.mockResolvedValue();
    await expect(service.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('keeps liveness independent from backing services', () => {
    expect(service.live()).toMatchObject({ status: 'ok', service: 'histock-api' });
  });
});
