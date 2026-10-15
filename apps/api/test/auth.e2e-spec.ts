import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { AuthEmailQueueService } from '../src/modules/auth/auth-email-queue.service';
import type { AuthEmailPayload } from '../src/modules/auth/auth.types';

type AuthSessionResponse = { id: string; current: boolean };

describe('authentication against PostgreSQL', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let emailQueue: {
    enqueue: jest.Mock<Promise<void>, [AuthEmailPayload]>;
  };
  const runId = randomUUID();
  const testEmails: string[] = [];
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    emailQueue = {
      enqueue: jest.fn<Promise<void>, [AuthEmailPayload]>().mockResolvedValue(undefined),
    };
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthEmailQueueService)
      .useValue(emailQueue)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (testEmails.length) {
      await prisma.user.deleteMany({ where: { email: { in: testEmails } } });
    }
    await app.close();
  });

  async function registerVerifiedUser(
    password = 'Correct horse battery staple! 41',
    emailOverride?: string,
  ) {
    const email =
      emailOverride?.trim().toLowerCase() ?? `phase2-${runId}-${testEmails.length}@example.test`;
    testEmails.push(email);
    const registration = await request(server())
      .post('/api/v1/auth/register')
      .send({ fullName: 'Phase Two Owner', email: ` ${email.toUpperCase()} `, password })
      .expect(202);
    expect(registration.body.message).toBe(
      'If an eligible account exists, instructions will be sent.',
    );

    const queuedMail = emailQueue.enqueue.mock.calls.at(-1)?.[0];
    if (!queuedMail) throw new Error('Expected queued verification email');
    const verificationToken = extractToken(queuedMail.text, 'verify-email');
    await request(server())
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken })
      .expect(200);
    return email;
  }

  function extractToken(text: string, path: string): string {
    const match = text.match(new RegExp(`${path}#token=([A-Za-z0-9_-]+)`));
    if (!match?.[1]) throw new Error(`Expected queued ${path} link`);
    return match[1];
  }

  async function login(email: string, password = 'Correct horse battery staple! 41') {
    const response = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password, deviceLabel: 'E2E device', platform: 'test' })
      .expect(200);
    expect(response.headers['cache-control']).toBe('no-store, private');
    return response.body as { accessToken: string; refreshToken: string; user: { id: string } };
  }

  it('registers normalized identities, verifies once, and rejects duplicate disclosure', async () => {
    const email = `phase2-${runId}-registration@example.test`;
    testEmails.push(email);
    emailQueue.enqueue.mockClear();
    const response = await request(server())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'New Owner',
        email: ` ${email.toUpperCase()} `,
        password: 'Correct horse battery staple! 42',
      })
      .expect(202);

    expect(JSON.stringify(response.body)).not.toContain('token');
    const saved = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(saved.email).toBe(email);
    expect(saved.passwordHash).not.toBe('Correct horse battery staple! 42');
    expect(saved.passwordHash).toMatch(/^\$argon2id\$/);
    const token = extractToken(emailQueue.enqueue.mock.calls[0][0].text, 'verify-email');
    await request(server()).post('/api/v1/auth/verify-email').send({ token }).expect(200);
    await request(server()).post('/api/v1/auth/verify-email').send({ token }).expect(400);

    const duplicate = await request(server())
      .post('/api/v1/auth/register')
      .send({ fullName: 'Other Name', email, password: 'Different password! 43' })
      .expect(202);
    expect(duplicate.body).toEqual(response.body);
  });

  it('authenticates optional credentials configured in the local environment', async () => {
    const configuredAccounts = [
      {
        email: process.env.LOGIN_ADMIN_MAIL,
        password: process.env.LOGIN_ADMIN_PASSWORD,
      },
      {
        email: process.env.LOGIN_USER_MAIL,
        password: process.env.LOGIN_TEST_PASSWORD,
      },
    ].filter((account): account is { email: string; password: string } =>
      Boolean(account.email?.trim() && account.password),
    );

    for (const account of configuredAccounts) {
      const email = account.email.trim().toLowerCase();
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (!existingUser) {
        await registerVerifiedUser(account.password, email);
      }

      const tokens = await login(email, account.password);
      const profile = await request(server())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${tokens.accessToken}`)
        .expect(200);
      expect(profile.body.email).toBe(email);
    }
  });

  it('rejects invalid registration fields and disabled accounts generically', async () => {
    await request(server())
      .post('/api/v1/auth/register')
      .send({ fullName: 'A', email: 'not-an-email', password: 'short' })
      .expect(400);

    const email = await registerVerifiedUser();
    await prisma.user.update({ where: { email }, data: { status: 'DISABLED' } });
    const response = await request(server())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Correct horse battery staple! 41' })
      .expect(401);
    expect(response.body.error).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect.',
    });
  });

  it('keeps registration and recovery responses generic when email queuing fails', async () => {
    const email = `phase2-${runId}-queue-failure@example.test`;
    testEmails.push(email);
    emailQueue.enqueue.mockRejectedValueOnce(new Error('Redis unavailable'));
    const registration = await request(server())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Queue Failure User',
        email,
        password: 'Correct horse battery staple! 43',
      })
      .expect(202);
    expect(registration.body.message).toBe(
      'If an eligible account exists, instructions will be sent.',
    );

    emailQueue.enqueue.mockRejectedValueOnce(new Error('Redis unavailable'));
    const recovery = await request(server())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(202);
    const unknownRecovery = await request(server())
      .post('/api/v1/auth/forgot-password')
      .send({ email: `missing-${runId}@example.test` })
      .expect(202);
    expect(recovery.body).toEqual(unknownRecovery.body);
  });

  it('protects profile access and invalidates access immediately after logout', async () => {
    const email = await registerVerifiedUser();
    const tokens = await login(email);

    await request(server()).get('/api/v1/auth/me').expect(401);
    const profile = await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(200);
    expect(profile.body).toMatchObject({ id: tokens.user.id, email });
    expect(profile.body.passwordHash).toBeUndefined();

    await request(server())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(200);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(401);
  });

  it('revokes selected sessions and supports logout from all devices', async () => {
    const email = await registerVerifiedUser();
    const firstDevice = await login(email);
    const secondDevice = await login(email);
    const sessions = await request(server())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${secondDevice.accessToken}`)
      .expect(200);
    expect(sessions.body).toHaveLength(2);
    const sessionRows = sessions.body as AuthSessionResponse[];
    const firstSession = sessionRows.find((session) => !session.current);
    if (!firstSession) throw new Error('Expected another active session');

    await request(server())
      .delete(`/api/v1/auth/sessions/${firstSession.id}`)
      .set('Authorization', `Bearer ${secondDevice.accessToken}`)
      .expect(200);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${firstDevice.accessToken}`)
      .expect(401);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${secondDevice.accessToken}`)
      .expect(200);

    await request(server())
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${secondDevice.accessToken}`)
      .expect(200);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${secondDevice.accessToken}`)
      .expect(401);
  });

  it('requires authentication by default and rejects invalid bearer tokens', async () => {
    await request(server()).get('/api/v1/auth/sessions').expect(401);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('uses HttpOnly browser cookies and enforces CSRF on cookie mutations', async () => {
    const email = await registerVerifiedUser();
    const response = await request(server())
      .post('/api/v1/auth/web/login')
      .send({
        email,
        password: 'Correct horse battery staple! 41',
        deviceLabel: 'Admin browser',
        platform: 'web',
      })
      .set('Origin', 'http://localhost:3000')
      .expect(200);

    expect(response.body.accessToken).toBeUndefined();
    expect(response.body.refreshToken).toBeUndefined();
    const cookieHeaderValue = response.headers['set-cookie'];
    const cookies: string[] = Array.isArray(cookieHeaderValue)
      ? cookieHeaderValue
      : cookieHeaderValue
        ? [cookieHeaderValue]
        : [];
    expect(cookies).toHaveLength(3);
    expect(cookies.find((cookie) => cookie.startsWith('histock_access='))).toContain('HttpOnly');
    expect(cookies.find((cookie) => cookie.startsWith('histock_refresh='))).toContain('HttpOnly');
    const cookieHeader = cookies.map((cookie) => cookie.split(';')[0]).join('; ');
    const csrf = cookieHeader.match(/histock_csrf=([^;]+)/)?.[1];
    if (!csrf) throw new Error('Expected a browser CSRF cookie');

    await request(server()).get('/api/v1/auth/me').set('Cookie', cookieHeader).expect(200);
    await request(server())
      .post('/api/v1/auth/web/logout')
      .set('Cookie', cookieHeader)
      .set('Origin', 'http://localhost:3000')
      .set('x-csrf-token', decodeURIComponent(csrf))
      .expect(200);
    await request(server()).get('/api/v1/auth/me').set('Cookie', cookieHeader).expect(401);

    const secondSession = await request(server())
      .post('/api/v1/auth/web/login')
      .send({
        email,
        password: 'Correct horse battery staple! 41',
        deviceLabel: 'Admin browser',
        platform: 'web',
      })
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    const secondCookieHeader = secondSession.headers['set-cookie'];
    const secondCookies: string[] = Array.isArray(secondCookieHeader)
      ? secondCookieHeader
      : secondCookieHeader
        ? [secondCookieHeader]
        : [];
    const noCsrfCookie = secondCookies
      .map((cookie) => cookie.split(';')[0])
      .filter((cookie) => !cookie.startsWith('histock_csrf='))
      .join('; ');
    await request(server())
      .post('/api/v1/auth/web/logout')
      .set('Cookie', noCsrfCookie)
      .set('Origin', 'http://localhost:3000')
      .expect(401);
  });

  it('allows exactly one concurrent refresh and revokes the family on replay', async () => {
    const email = await registerVerifiedUser();
    const tokens = await login(email);
    const refreshRequest = () =>
      request(server()).post('/api/v1/auth/refresh').send({ refreshToken: tokens.refreshToken });

    const responses = await Promise.all([refreshRequest(), refreshRequest()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 401]);
    const winner = responses.find(({ status }) => status === 200);
    if (!winner) throw new Error('Expected one refresh request to win');
    const tokenPair = winner.body as { accessToken: string };
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokenPair.accessToken}`)
      .expect(401);
  });

  it('rejects refresh tokens whose session has expired', async () => {
    const email = await registerVerifiedUser();
    const tokens = await login(email);
    const sessions = await request(server())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(200);
    const currentSession = (sessions.body as AuthSessionResponse[]).find(
      (session) => session.current,
    );
    if (!currentSession) throw new Error('Expected a current session');
    await prisma.authSession.update({
      where: { id: currentSession.id },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    await request(server())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: tokens.refreshToken })
      .expect(401);
  });

  it('resets a password once and revokes every existing session', async () => {
    const oldPassword = 'Correct horse battery staple! 41';
    const email = await registerVerifiedUser(oldPassword);
    const tokens = await login(email, oldPassword);
    emailQueue.enqueue.mockClear();
    await request(server()).post('/api/v1/auth/forgot-password').send({ email }).expect(202);
    const resetMail = emailQueue.enqueue.mock.calls[0]?.[0];
    if (!resetMail) throw new Error('Expected queued password reset email');
    const resetToken = extractToken(resetMail.text, 'reset-password');
    const newPassword = 'New correct horse battery staple! 44';
    const resets = await Promise.all([
      request(server())
        .post('/api/v1/auth/reset-password')
        .send({ token: resetToken, password: newPassword }),
      request(server())
        .post('/api/v1/auth/reset-password')
        .send({ token: resetToken, password: newPassword }),
    ]);
    expect(resets.map(({ status }) => status).sort()).toEqual([200, 400]);
    await request(server())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(401);
    await login(email, newPassword);
  });

  it('limits recovery by account while returning a generic response', async () => {
    const email = `phase2-${runId}-limited@example.test`;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await request(server()).post('/api/v1/auth/forgot-password').send({ email }).expect(202);
    }
    const limited = await request(server())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(429);
    const errorBody = limited.body as { error: { code: string } };
    expect(errorBody.error.code).toBe('RATE_LIMITED');
  });
});
