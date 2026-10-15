import { createDecipheriv, createHash } from 'node:crypto';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import nodemailer from 'nodemailer';
import { AUTH_EMAIL_JOB, AUTH_EMAIL_QUEUE } from './auth.constants';
import type { AuthEmailPayload } from './auth.types';

interface EncryptedMailPayload {
  readonly iv: string;
  readonly tag: string;
  readonly data: string;
}

@Processor(AUTH_EMAIL_QUEUE)
export class AuthEmailProcessor extends WorkerHost {
  private readonly logger = new Logger(AuthEmailProcessor.name);

  constructor(private readonly config: ConfigService) {
    super();
  }

  async process(job: Job<EncryptedMailPayload>): Promise<void> {
    if (job.name !== AUTH_EMAIL_JOB) return;
    const key = createHash('sha256')
      .update(this.config.getOrThrow<string>('MAIL_QUEUE_ENCRYPTION_KEY'))
      .digest();
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(job.data.iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(job.data.tag, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(job.data.data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    const message = JSON.parse(plaintext) as AuthEmailPayload;
    const transporter = nodemailer.createTransport({
      host: this.config.getOrThrow<string>('SMTP_HOST'),
      port: this.config.getOrThrow<number>('SMTP_PORT'),
      secure: this.config.getOrThrow<boolean>('SMTP_SECURE'),
      auth: this.config.get<string>('SMTP_USER')
        ? {
            user: this.config.getOrThrow<string>('SMTP_USER'),
            pass: this.config.getOrThrow<string>('SMTP_PASSWORD'),
          }
        : undefined,
    });
    try {
      await transporter.sendMail({
        from: this.config.getOrThrow<string>('MAIL_FROM'),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    } catch (error) {
      this.logger.error('Authentication email delivery failed');
      throw error;
    } finally {
      transporter.close();
    }
  }
}
