import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ACCESS_TOKEN_TTL_SECONDS, PASSWORD_HASH_OPTIONS } from './auth.constants';
import { AuthEmailQueueService } from './auth-email-queue.service';
import { AuthException } from './auth-exception';
import { AuthRateLimitService } from './auth-rate-limit.service';
import type { AuthPrincipal, SafeUser, TokenPair } from './auth.types';
import { createOpaqueToken, hashToken, normalizeEmail, safeUser } from './auth.utils';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { UpdateProfileDto } from './dto/update-profile.dto';

const genericRecoveryMessage = 'If an eligible account exists, instructions will be sent.';
const invalidCredentialsMessage = 'Email or password is incorrect.';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly dummyPasswordHash = argon2.hash(
    randomUUID() + randomUUID(),
    PASSWORD_HASH_OPTIONS,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mailQueue: AuthEmailQueueService,
    private readonly rateLimit: AuthRateLimitService,
  ) {}

  async register(dto: RegisterDto, ip: string): Promise<{ message: string }> {
    await this.rateLimit.assertAllowed('register', ip, dto.email);
    const email = normalizeEmail(dto.email);
    const passwordHash = await argon2.hash(dto.password, PASSWORD_HASH_OPTIONS);
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) return { message: genericRecoveryMessage };

    const rawToken = createOpaqueToken();
    let user: { id: string; email: string; fullName: string };
    try {
      user = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.user.create({
          data: { email, fullName: dto.fullName, passwordHash },
          select: { id: true, email: true, fullName: true },
        });
        await transaction.emailVerificationToken.create({
          data: {
            userId: created.id,
            tokenHash: hashToken(rawToken),
            expiresAt: this.addHours(this.config.getOrThrow<number>('AUTH_VERIFICATION_TTL_HOURS')),
          },
        });
        await transaction.securityEvent.create({
          data: {
            userId: created.id,
            eventType: 'registration_requested',
            ipAddress: this.safeIp(ip),
          },
        });
        return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return { message: genericRecoveryMessage };
      }
      throw error;
    }

    await this.enqueueVerification(user, rawToken);
    return { message: genericRecoveryMessage };
  }

  async login(
    dto: LoginDto,
    ip: string,
  ): Promise<TokenPair | { verificationRequired: true; user: SafeUser }> {
    await this.rateLimit.assertAllowed('login', ip, dto.email);
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });
    const hash = user?.passwordHash ?? (await this.dummyPasswordHash);
    const passwordMatches = await argon2.verify(hash, dto.password).catch(() => false);
    if (!user || !passwordMatches || user.status !== 'ACTIVE') {
      await this.recordEvent(user?.id, 'login_rejected', ip);
      throw new AuthException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        invalidCredentialsMessage,
      );
    }
    if (!user.emailVerifiedAt) {
      return { verificationRequired: true, user: safeUser(user) };
    }

    const pair = await this.createSession(user, dto.deviceLabel, dto.platform, ip);
    await this.recordEvent(user.id, 'login_succeeded', ip);
    return pair;
  }

  async refresh(rawRefreshToken: string, ip: string): Promise<TokenPair> {
    await this.rateLimit.assertAllowed('refresh', ip);
    const oldHash = hashToken(rawRefreshToken);
    const nextToken = createOpaqueToken();
    const nextHash = hashToken(nextToken);
    const now = new Date();
    const result = await this.prisma.$transaction(
      async (transaction) => {
        const session = await transaction.authSession.findUnique({
          where: { currentRefreshTokenHash: oldHash },
          include: { user: true },
        });
        if (
          session &&
          session.revokedAt === null &&
          session.expiresAt > now &&
          session.user.status === 'ACTIVE' &&
          session.user.emailVerifiedAt !== null
        ) {
          const updated = await transaction.authSession.updateMany({
            where: {
              id: session.id,
              currentRefreshTokenHash: oldHash,
              revokedAt: null,
              expiresAt: { gt: now },
            },
            data: { currentRefreshTokenHash: nextHash, lastUsedAt: now },
          });
          if (updated.count === 1) {
            await transaction.refreshTokenHistory.create({
              data: {
                sessionId: session.id,
                tokenHash: oldHash,
                consumedAt: now,
                expiresAt: session.expiresAt,
              },
            });
            await transaction.securityEvent.create({
              data: {
                userId: session.userId,
                eventType: 'refresh_rotated',
                ipAddress: this.safeIp(ip),
              },
            });
            return { kind: 'rotated' as const, session, refreshToken: nextToken };
          }
        }

        const consumed = await transaction.refreshTokenHistory.findUnique({
          where: { tokenHash: oldHash },
          include: { session: true },
        });
        if (consumed) {
          await transaction.authSession.updateMany({
            where: { tokenFamilyId: consumed.session.tokenFamilyId, revokedAt: null },
            data: { revokedAt: now, revokeReason: 'refresh_reuse_detected' },
          });
          await transaction.securityEvent.create({
            data: {
              userId: consumed.session.userId,
              eventType: 'refresh_reuse_detected',
              ipAddress: this.safeIp(ip),
            },
          });
          return { kind: 'replay' as const };
        }
        return { kind: 'invalid' as const };
      },
      { maxWait: 15_000, timeout: 15_000 },
    );

    if (result.kind !== 'rotated') {
      throw new AuthException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid or expired.',
      );
    }
    return this.tokenPair(result.session.user, result.session.id, nextToken);
  }

  async logout(principal: AuthPrincipal, ip: string): Promise<{ success: true }> {
    await this.prisma.authSession.updateMany({
      where: { id: principal.sessionId, userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: 'logout' },
    });
    await this.recordEvent(principal.userId, 'logout', ip);
    return { success: true };
  }

  async logoutAll(principal: AuthPrincipal, ip: string): Promise<{ success: true }> {
    await this.prisma.authSession.updateMany({
      where: { userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: 'logout_all' },
    });
    await this.recordEvent(principal.userId, 'logout_all', ip);
    return { success: true };
  }

  async me(principal: AuthPrincipal): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id: principal.userId } });
    if (!user || user.status !== 'ACTIVE')
      throw new AuthException(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHENTICATED',
        'Authentication is required.',
      );
    return safeUser(user);
  }

  async updateProfile(principal: AuthPrincipal, dto: UpdateProfileDto): Promise<SafeUser> {
    const user = await this.prisma.user.update({
      where: { id: principal.userId },
      data: { ...(dto.fullName ? { fullName: dto.fullName } : {}) },
    });
    return safeUser(user);
  }

  async sessions(principal: AuthPrincipal) {
    const sessions = await this.prisma.authSession.findMany({
      where: { userId: principal.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        deviceLabel: true,
        platform: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({ ...session, current: session.id === principal.sessionId }));
  }

  async revokeSession(
    principal: AuthPrincipal,
    sessionId: string,
    ip: string,
  ): Promise<{ success: true }> {
    const updated = await this.prisma.authSession.updateMany({
      where: { id: sessionId, userId: principal.userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: 'session_revoked' },
    });
    if (updated.count === 0)
      throw new AuthException(HttpStatus.NOT_FOUND, 'SESSION_NOT_FOUND', 'Session not found.');
    await this.recordEvent(principal.userId, 'session_revoked', ip);
    return { success: true };
  }

  async verifyEmail(rawToken: string, ip: string): Promise<{ success: true }> {
    await this.rateLimit.assertAllowed('verify-email', ip);
    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const result = await this.prisma.$transaction(async (transaction) => {
      const token = await transaction.emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!token || token.consumedAt || token.expiresAt <= now) return false;
      const consumed = await transaction.emailVerificationToken.updateMany({
        where: { id: token.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return false;
      await transaction.user.update({
        where: { id: token.userId },
        data: { emailVerifiedAt: now },
      });
      await transaction.securityEvent.create({
        data: { userId: token.userId, eventType: 'email_verified', ipAddress: this.safeIp(ip) },
      });
      return true;
    });
    if (!result)
      throw new AuthException(
        HttpStatus.BAD_REQUEST,
        'INVALID_VERIFICATION_TOKEN',
        'Verification token is invalid or expired.',
      );
    return { success: true };
  }

  async resendVerification(emailValue: string, ip: string): Promise<{ message: string }> {
    await this.rateLimit.assertAllowed('resend-verification', ip, emailValue);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(emailValue) },
    });
    if (user?.status === 'ACTIVE' && !user.emailVerifiedAt) {
      const rawToken = createOpaqueToken();
      await this.prisma.$transaction(async (transaction) => {
        await transaction.emailVerificationToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        await transaction.emailVerificationToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(rawToken),
            expiresAt: this.addHours(this.config.getOrThrow<number>('AUTH_VERIFICATION_TTL_HOURS')),
          },
        });
      });
      await this.enqueueVerification(user, rawToken);
    }
    await this.recordEvent(user?.id, 'verification_email_requested', ip);
    return { message: genericRecoveryMessage };
  }

  async forgotPassword(emailValue: string, ip: string): Promise<{ message: string }> {
    await this.rateLimit.assertAllowed('forgot-password', ip, emailValue);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(emailValue) },
    });
    if (user?.status === 'ACTIVE') {
      const rawToken = createOpaqueToken();
      await this.prisma.$transaction(async (transaction) => {
        await transaction.passwordResetToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        await transaction.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(rawToken),
            expiresAt: this.addMinutes(this.config.getOrThrow<number>('AUTH_RESET_TTL_MINUTES')),
          },
        });
      });
      const link = `${this.config.getOrThrow<string>('APP_PUBLIC_URL')}/reset-password#token=${encodeURIComponent(rawToken)}`;
      await this.enqueueEmail({
        to: user.email,
        subject: 'Reset your HiStock password',
        text: `Use this one-time link to reset your password: ${link}`,
        html: `<p>Use this one-time link to reset your password:</p><p><a href="${link}">Reset password</a></p>`,
      });
    }
    await this.recordEvent(user?.id, 'password_reset_requested', ip);
    return { message: genericRecoveryMessage };
  }

  async resetPassword(rawToken: string, password: string, ip: string): Promise<{ success: true }> {
    await this.rateLimit.assertAllowed('reset-password', ip);
    const passwordHash = await argon2.hash(password, PASSWORD_HASH_OPTIONS);
    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const result = await this.prisma.$transaction(async (transaction) => {
      const token = await transaction.passwordResetToken.findUnique({ where: { tokenHash } });
      if (!token || token.consumedAt || token.expiresAt <= now) return false;
      const consumed = await transaction.passwordResetToken.updateMany({
        where: { id: token.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return false;
      await transaction.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await transaction.passwordResetToken.updateMany({
        where: { userId: token.userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await transaction.authSession.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'password_reset' },
      });
      await transaction.securityEvent.create({
        data: {
          userId: token.userId,
          eventType: 'password_reset_completed',
          ipAddress: this.safeIp(ip),
        },
      });
      return true;
    });
    if (!result)
      throw new AuthException(
        HttpStatus.BAD_REQUEST,
        'INVALID_RESET_TOKEN',
        'Reset token is invalid or expired.',
      );
    return { success: true };
  }

  private async createSession(
    user: {
      id: string;
      email: string;
      fullName: string;
      emailVerifiedAt: Date | null;
      status: string;
    },
    deviceLabel: string,
    platform: string,
    ip: string,
  ): Promise<TokenPair> {
    const refreshToken = createOpaqueToken();
    const expiresAt = this.addDays(this.config.getOrThrow<number>('AUTH_REFRESH_TOKEN_TTL_DAYS'));
    const session = await this.prisma.authSession.create({
      data: {
        userId: user.id,
        tokenFamilyId: randomUUID(),
        currentRefreshTokenHash: hashToken(refreshToken),
        deviceLabel: this.safeLabel(deviceLabel),
        platform: this.safeLabel(platform),
        expiresAt,
      },
      select: { id: true },
    });
    await this.recordEvent(user.id, 'session_created', ip);
    return this.tokenPair(user, session.id, refreshToken);
  }

  private async tokenPair(
    user: {
      id: string;
      email: string;
      fullName: string;
      emailVerifiedAt: Date | null;
      status: string;
    },
    sessionId: string,
    refreshToken: string,
  ): Promise<TokenPair> {
    const expiresIn = this.config.get<number>(
      'AUTH_ACCESS_TOKEN_TTL_SECONDS',
      ACCESS_TOKEN_TTL_SECONDS,
    );
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, sid: sessionId },
      {
        secret: this.config.getOrThrow<string>('AUTH_JWT_SECRET'),
        algorithm: 'HS256',
        issuer: this.config.getOrThrow<string>('AUTH_JWT_ISSUER'),
        audience: this.config.getOrThrow<string>('AUTH_JWT_AUDIENCE'),
        expiresIn,
      },
    );
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn,
      user: safeUser(user),
    };
  }

  private async enqueueVerification(
    user: { email: string; fullName: string },
    rawToken: string,
  ): Promise<void> {
    const link = `${this.config.getOrThrow<string>('APP_PUBLIC_URL')}/verify-email#token=${encodeURIComponent(rawToken)}`;
    await this.enqueueEmail({
      to: user.email,
      subject: 'Verify your HiStock email',
      text: `Hello ${user.fullName}, verify your email using this one-time link: ${link}`,
      html: `<p>Hello ${this.escapeHtml(user.fullName)},</p><p><a href="${link}">Verify your email</a></p>`,
    });
  }

  private async enqueueEmail(payload: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<void> {
    try {
      await this.mailQueue.enqueue(payload);
    } catch {
      this.logger.warn('Authentication email could not be queued');
    }
  }

  private async recordEvent(
    userId: string | undefined,
    eventType: string,
    ip: string,
  ): Promise<void> {
    try {
      await this.prisma.securityEvent.create({
        data: { userId: userId ?? null, eventType, ipAddress: this.safeIp(ip) },
      });
    } catch {
      this.logger.warn(`Unable to record authentication event: ${eventType}`);
    }
  }

  private safeIp(ip: string): string | undefined {
    return ip && ip.length <= 45 ? ip : undefined;
  }

  private safeLabel(value: string): string {
    const safeValue = [...value]
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint >= 32 && !(codePoint >= 127 && codePoint <= 159);
      })
      .join('');
    return safeValue.trim().slice(0, 120) || 'Unknown';
  }

  private escapeHtml(value: string): string {
    return value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[character] ?? character,
    );
  }

  private addHours(hours: number): Date {
    return new Date(Date.now() + hours * 3_600_000);
  }
  private addMinutes(minutes: number): Date {
    return new Date(Date.now() + minutes * 60_000);
  }
  private addDays(days: number): Date {
    return new Date(Date.now() + days * 86_400_000);
  }
}
