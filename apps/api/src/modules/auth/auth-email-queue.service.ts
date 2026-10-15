import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { AUTH_EMAIL_JOB, AUTH_EMAIL_QUEUE } from './auth.constants';
import type { AuthEmailPayload } from './auth.types';

@Injectable()
export class AuthEmailQueueService {
  constructor(
    @InjectQueue(AUTH_EMAIL_QUEUE) private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  async enqueue(payload: AuthEmailPayload): Promise<void> {
    const key = createHash('sha256')
      .update(this.config.getOrThrow<string>('MAIL_QUEUE_ENCRYPTION_KEY'))
      .digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);

    await this.queue.add(
      AUTH_EMAIL_JOB,
      {
        iv: iv.toString('base64url'),
        tag: cipher.getAuthTag().toString('base64url'),
        data: encrypted.toString('base64url'),
      },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }
}
