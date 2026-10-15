import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { REFRESH_TOKEN_BYTES } from './auth.constants';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function createOpaqueToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
}

export function safeUser(user: {
  id: string;
  email: string;
  fullName: string;
  emailVerifiedAt: Date | null;
  status: string;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    emailVerified: user.emailVerifiedAt !== null,
    status: user.status,
  } as const;
}

export function constantTimeEquals(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue, 'utf8');
  const right = Buffer.from(rightValue, 'utf8');
  return left.length === right.length && timingSafeEqual(left, right);
}
