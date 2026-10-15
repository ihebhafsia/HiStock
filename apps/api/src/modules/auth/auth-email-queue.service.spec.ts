import { createDecipheriv, createHash } from 'node:crypto';
import { AUTH_EMAIL_JOB } from './auth.constants';
import { AuthEmailQueueService } from './auth-email-queue.service';

describe('AuthEmailQueueService', () => {
  it('encrypts email payloads before storing them in Redis', async () => {
    const secret = 'test-mail-encryption-key-with-more-than-32-bytes';
    const queue = { add: jest.fn().mockResolvedValue(undefined) };
    const config = {
      getOrThrow: jest.fn().mockReturnValue(secret),
    };
    const service = new AuthEmailQueueService(queue as never, config as never);
    const rawToken = 'single-use-secret-token';

    await service.enqueue({
      to: 'owner@example.test',
      subject: 'Verify account',
      text: `Use ${rawToken}`,
      html: `<p>Use ${rawToken}</p>`,
    });

    expect(queue.add).toHaveBeenCalledWith(
      AUTH_EMAIL_JOB,
      expect.objectContaining({
        iv: expect.any(String),
        tag: expect.any(String),
        data: expect.any(String),
      }),
      expect.objectContaining({ attempts: 5 }),
    );
    expect(queue.add.mock.calls[0][0]).toBe(AUTH_EMAIL_JOB);
    expect(queue.add.mock.calls[0][1]).not.toContain(rawToken);

    const encrypted = queue.add.mock.calls[0][1] as {
      iv: string;
      tag: string;
      data: string;
    };
    const key = createHash('sha256').update(secret).digest();
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(encrypted.iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(encrypted.tag, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(encrypted.data, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    expect(JSON.parse(plaintext)).toMatchObject({
      to: 'owner@example.test',
      text: `Use ${rawToken}`,
    });
  });
});
