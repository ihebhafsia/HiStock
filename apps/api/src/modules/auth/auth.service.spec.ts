import { HttpStatus } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { AuthException } from './auth-exception';
import { hashToken } from './auth.utils';

const user = {
  id: '8b622456-010e-4d9a-96a1-ef7c2c96cd72',
  email: 'owner@example.com',
  fullName: 'Test Owner',
  passwordHash: '',
  emailVerifiedAt: new Date('2026-01-01T00:00:00.000Z'),
  status: 'ACTIVE',
  createdAt: new Date(),
  updatedAt: new Date(),
};

type AsyncMock = jest.Mock<Promise<unknown>, unknown[]>;
type SyncMock = jest.Mock<unknown, unknown[]>;
type MockGroup = Record<string, AsyncMock>;
type TransactionMock = {
  authSession: MockGroup;
  refreshTokenHistory: MockGroup;
  emailVerificationToken: MockGroup;
  passwordResetToken: MockGroup;
  securityEvent: MockGroup;
  user: MockGroup;
};
type PrismaMock = {
  $transaction: AsyncMock;
  authSession: MockGroup;
  emailVerificationToken: MockGroup;
  passwordResetToken: MockGroup;
  securityEvent: MockGroup;
  user: MockGroup;
};

function asyncMock(): AsyncMock {
  return jest.fn<Promise<unknown>, unknown[]>();
}

function syncMock(): SyncMock {
  return jest.fn<unknown, unknown[]>();
}

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaMock;
  let transaction: TransactionMock;
  let jwt: { signAsync: jest.Mock<Promise<string>, unknown[]> };
  let config: { get: SyncMock; getOrThrow: SyncMock };
  let mailQueue: { enqueue: AsyncMock };
  let rateLimit: { assertAllowed: AsyncMock };

  beforeEach(() => {
    transaction = {
      authSession: {
        findUnique: asyncMock(),
        updateMany: asyncMock(),
      },
      refreshTokenHistory: {
        create: asyncMock(),
        findUnique: asyncMock(),
      },
      emailVerificationToken: {
        create: asyncMock(),
        findUnique: asyncMock(),
        updateMany: asyncMock(),
      },
      passwordResetToken: {
        create: asyncMock(),
        findUnique: asyncMock(),
        updateMany: asyncMock(),
      },
      securityEvent: { create: asyncMock() },
      user: { create: asyncMock(), update: asyncMock() },
    };
    const transactionRunner = asyncMock();
    transactionRunner.mockImplementation((...args: unknown[]) => {
      const callback = args[0];
      if (typeof callback !== 'function') {
        return Promise.reject(new Error('Expected a transaction callback'));
      }
      return Promise.resolve(
        (callback as (value: TransactionMock) => Promise<unknown>)(transaction),
      );
    });
    prisma = {
      $transaction: transactionRunner,
      authSession: {
        create: asyncMock(),
        findMany: asyncMock(),
        updateMany: asyncMock(),
      },
      emailVerificationToken: { updateMany: asyncMock() },
      passwordResetToken: { updateMany: asyncMock() },
      securityEvent: { create: asyncMock() },
      user: { findUnique: asyncMock(), update: asyncMock() },
    };
    jwt = {
      signAsync: jest.fn<Promise<string>, unknown[]>().mockResolvedValue('signed-access-token'),
    };
    config = {
      get: syncMock(),
      getOrThrow: syncMock(),
    };
    config.get.mockImplementation((...args: unknown[]) => args[1]);
    const configValues: Record<string, unknown> = {
      AUTH_JWT_SECRET: 'test-signing-secret-with-at-least-32-bytes',
      AUTH_JWT_ISSUER: 'https://api.test.histock',
      AUTH_JWT_AUDIENCE: 'histock-clients',
      AUTH_ACCESS_TOKEN_TTL_SECONDS: 600,
      AUTH_REFRESH_TOKEN_TTL_DAYS: 30,
      AUTH_VERIFICATION_TTL_HOURS: 24,
      AUTH_RESET_TTL_MINUTES: 20,
    };
    config.getOrThrow.mockImplementation((...args: unknown[]) => configValues[String(args[0])]);
    mailQueue = { enqueue: asyncMock() };
    rateLimit = { assertAllowed: asyncMock() };
    service = new AuthService(
      prisma as never,
      jwt as never,
      config as never,
      mailQueue as never,
      rateLimit as never,
    );
  });

  it('returns the same generic error for unknown users and incorrect passwords', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.login(
        {
          email: 'missing@example.com',
          password: 'wrong-password',
          deviceLabel: 'Phone',
          platform: 'android',
        },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
      response: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    });

    prisma.user.findUnique.mockResolvedValue({
      ...user,
      passwordHash: await argon2.hash('different-password'),
    });
    await expect(
      service.login(
        {
          email: user.email,
          password: 'wrong-password',
          deviceLabel: 'Phone',
          platform: 'android',
        },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    });
  });

  it('rejects suspended accounts with the same credential error', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      status: 'SUSPENDED',
      passwordHash: await argon2.hash('correct-password'),
    });
    await expect(
      service.login(
        {
          email: user.email,
          password: 'correct-password',
          deviceLabel: 'Phone',
          platform: 'android',
        },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'INVALID_CREDENTIALS' },
    });
  });

  it('requires email verification before creating a session', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      emailVerifiedAt: null,
      passwordHash: await argon2.hash('correct-password'),
    });
    const result = await service.login(
      {
        email: user.email,
        password: 'correct-password',
        deviceLabel: 'Phone',
        platform: 'android',
      },
      '127.0.0.1',
    );

    expect(result).toMatchObject({ verificationRequired: true });
    expect(prisma.authSession.create).not.toHaveBeenCalled();
  });

  it('creates a session after valid credentials', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      passwordHash: await argon2.hash('correct-password'),
    });
    prisma.authSession.create.mockResolvedValue({ id: 'session-id' });

    const result = await service.login(
      {
        email: ' OWNER@example.com ',
        password: 'correct-password',
        deviceLabel: 'Phone',
        platform: 'android',
      },
      '127.0.0.1',
    );

    expect(result).toMatchObject({
      accessToken: 'signed-access-token',
      tokenType: 'Bearer',
      user: { id: user.id, email: user.email, emailVerified: true },
    });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: user.email } });
    expect(prisma.authSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: user.id, deviceLabel: 'Phone' }),
      }),
    );
    expect(JSON.stringify(prisma.authSession.create.mock.calls)).not.toContain('correct-password');
  });

  it('rotates refresh tokens and stores only their hashes', async () => {
    const rawToken = 'a'.repeat(43);
    transaction.authSession.findUnique.mockResolvedValue({
      id: 'session-id',
      userId: user.id,
      tokenFamilyId: 'family-id',
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      user,
    });
    transaction.authSession.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.refresh(rawToken, '127.0.0.1');

    expect(result).toMatchObject({ accessToken: 'signed-access-token', user: { id: user.id } });
    expect(transaction.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ currentRefreshTokenHash: hashToken(rawToken) }),
      }),
    );
    expect(transaction.refreshTokenHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tokenHash: hashToken(rawToken) }),
      }),
    );
    expect(result.refreshToken).not.toBe(rawToken);
  });

  it('revokes the token family when a consumed refresh token is reused', async () => {
    transaction.authSession.findUnique.mockResolvedValue({
      id: 'session-id',
      userId: user.id,
      tokenFamilyId: 'family-id',
      expiresAt: new Date(Date.now() + 86_400_000),
      revokedAt: null,
      user,
    });
    transaction.authSession.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    transaction.refreshTokenHistory.findUnique.mockResolvedValue({
      session: { userId: user.id, tokenFamilyId: 'family-id' },
    });

    await expect(service.refresh('b'.repeat(43), '127.0.0.1')).rejects.toBeInstanceOf(
      AuthException,
    );
    expect(transaction.authSession.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tokenFamilyId: 'family-id', revokedAt: null },
        data: expect.objectContaining({ revokeReason: 'refresh_reuse_detected' }),
      }),
    );
  });
});
