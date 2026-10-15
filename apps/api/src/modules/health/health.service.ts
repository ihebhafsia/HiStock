import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { DependencyHealth, HealthResponse, LivenessResponse } from '@histock/api-contract';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  live(): LivenessResponse {
    return { status: 'ok', service: 'histock-api', timestamp: new Date().toISOString() };
  }

  async ready(): Promise<HealthResponse> {
    const [database, redis] = await Promise.allSettled([this.prisma.ping(), this.redis.ping()]);
    const dependencies = {
      database: this.toDependencyHealth(database),
      redis: this.toDependencyHealth(redis),
    } as const;

    if (dependencies.database === 'down' || dependencies.redis === 'down') {
      throw new ServiceUnavailableException({
        code: 'DEPENDENCY_UNAVAILABLE',
        message: 'A required service is unavailable',
      });
    }

    return {
      status: 'ok',
      service: 'histock-api',
      version: '1',
      timestamp: new Date().toISOString(),
      dependencies,
    };
  }

  private toDependencyHealth(result: PromiseSettledResult<void>): DependencyHealth {
    return result.status === 'fulfilled' ? 'up' : 'down';
  }
}
