import type { Request } from 'express';

export interface AuthPrincipal {
  readonly userId: string;
  readonly sessionId: string;
}

export interface AccessTokenClaims {
  readonly sub: string;
  readonly sid: string;
  readonly iat: number;
  readonly exp: number;
  readonly iss: string;
  readonly aud: string | string[];
}

export interface AuthenticatedRequest extends Request {
  user: AuthPrincipal;
}

export interface SafeUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly emailVerified: boolean;
  readonly status: string;
}

export interface TokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
  readonly user: SafeUser;
}

export interface AuthEmailPayload {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}
