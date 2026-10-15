import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { JwtModule } from '@nestjs/jwt';
import { AuthController, UsersController } from './auth.controller';
import { AUTH_EMAIL_QUEUE } from './auth.constants';
import { AuthEmailProcessor } from './auth-email.processor';
import { AuthEmailQueueService } from './auth-email-queue.service';
import { AuthGuard } from './auth.guard';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { AuthService } from './auth.service';
import { NoStoreInterceptor } from './no-store.interceptor';

const isTest = process.env.NODE_ENV === 'test';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('AUTH_JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256' as const,
          issuer: config.getOrThrow<string>('AUTH_JWT_ISSUER'),
          audience: config.getOrThrow<string>('AUTH_JWT_AUDIENCE'),
        },
      }),
    }),
    ...(!isTest
      ? [
          BullModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
              const redis = new URL(config.getOrThrow<string>('REDIS_URL'));
              return {
                connection: {
                  host: redis.hostname,
                  port: Number(redis.port || 6379),
                  username: redis.username ? decodeURIComponent(redis.username) : undefined,
                  password: redis.password ? decodeURIComponent(redis.password) : undefined,
                  db: Number(redis.pathname.slice(1) || 0),
                  maxRetriesPerRequest: null,
                  ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
                },
              };
            },
          }),
          BullModule.registerQueue({ name: AUTH_EMAIL_QUEUE }),
        ]
      : []),
  ],
  controllers: [AuthController, UsersController],
  providers: [
    AuthService,
    AuthRateLimitService,
    AuthEmailQueueService,
    AuthGuard,
    NoStoreInterceptor,
    ...(isTest
      ? [
          {
            provide: getQueueToken(AUTH_EMAIL_QUEUE),
            useValue: { add: () => Promise.resolve(undefined) },
          },
        ]
      : [AuthEmailProcessor]),
  ],
  exports: [AuthGuard, AuthEmailQueueService],
})
export class AuthModule {}
