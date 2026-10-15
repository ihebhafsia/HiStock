import { createHmac } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthException } from './auth-exception';
import { normalizeEmail } from './auth.utils';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Injectable()
export class AuthRateLimitService {
  constructor(
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  async assertAllowed(action: string, ip: string, email?: string): Promise<void> {
    const ttl = this.config.get<number>('AUTH_RATE_LIMIT_WINDOW_MS', 60_000);
    const ipLimit = this.config.get<number>('AUTH_RATE_LIMIT_IP_MAX', 20);
    const accountLimit = this.config.get<number>('AUTH_RATE_LIMIT_ACCOUNT_MAX', 8);
    const hashKey = this.config.getOrThrow<string>('AUTH_JWT_SECRET');
    const ipHash = createHmac('sha256', hashKey).update(ip).digest('hex');
    const allowedByIp = await this.redis.consumeFixedWindow(
      `auth:rate:${action}:ip:${ipHash}`,
      ttl,
      ipLimit,
    );
    const allowedByAccount =
      email === undefined ||
      (await this.redis.consumeFixedWindow(
        `auth:rate:${action}:account:${createHmac('sha256', hashKey).update(normalizeEmail(email)).digest('hex')}`,
        ttl,
        accountLimit,
      ));
    if (!allowedByIp || !allowedByAccount) {
      throw new AuthException(
        HttpStatus.TOO_MANY_REQUESTS,
        'RATE_LIMITED',
        'Too many attempts. Try again later.',
      );
    }
  }
}
