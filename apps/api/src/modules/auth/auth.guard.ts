import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { parseCorsOrigins } from '../../config/environment';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { IS_PUBLIC_ROUTE } from './public.decorator';
import { constantTimeEquals } from './auth.utils';
import type { AccessTokenClaims, AuthenticatedRequest } from './auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.header('authorization');
    const cookieToken = this.readCookie(request, 'histock_access');
    const usingCookie = !authorization && cookieToken !== undefined;
    if (usingCookie && !this.isSafeMethod(request.method)) {
      this.assertCsrf(request);
    }
    if (authorization && !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    const token = authorization ? authorization.slice(7).trim() : cookieToken;
    if (!token || token.length > 4096) throw new UnauthorizedException();

    let claims: AccessTokenClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessTokenClaims>(token, {
        secret: this.config.getOrThrow<string>('AUTH_JWT_SECRET'),
        issuer: this.config.getOrThrow<string>('AUTH_JWT_ISSUER'),
        audience: this.config.getOrThrow<string>('AUTH_JWT_AUDIENCE'),
        algorithms: ['HS256'],
      });
      if (!claims.sub || !claims.sid || !claims.iat || !claims.exp) {
        throw new UnauthorizedException();
      }
    } catch {
      throw new UnauthorizedException();
    }

    if (!claims.sub || !claims.sid || !claims.iat || !claims.exp) {
      throw new UnauthorizedException();
    }
    const session = await this.prisma.authSession.findFirst({
      where: {
        id: claims.sid,
        userId: claims.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: 'ACTIVE' },
      },
      select: { id: true, userId: true },
    });
    if (!session) throw new UnauthorizedException();
    request.user = { userId: session.userId, sessionId: session.id };
    return true;
  }

  private readCookie(request: Request, name: string): string | undefined {
    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) return undefined;
    for (const part of cookieHeader.split(';')) {
      const separator = part.indexOf('=');
      if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return undefined;
      }
    }
    return undefined;
  }

  private isSafeMethod(method: string): boolean {
    return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  }

  private assertCsrf(request: Request): void {
    const origin = request.header('origin');
    const allowedOrigins = parseCorsOrigins(
      this.config.get<string>('CORS_ORIGINS', 'http://localhost:3000'),
    );
    const csrfCookie = this.readCookie(request, 'histock_csrf');
    const csrfHeader = request.header('x-csrf-token');
    if (
      !origin ||
      !allowedOrigins.includes(origin) ||
      !csrfCookie ||
      !csrfHeader ||
      !constantTimeEquals(csrfCookie, csrfHeader)
    ) {
      throw new UnauthorizedException();
    }
  }
}
