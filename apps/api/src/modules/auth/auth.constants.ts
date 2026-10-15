export const AUTH_EMAIL_QUEUE = 'histock-auth-email';
export const AUTH_EMAIL_JOB = 'send-auth-email';
export const ACCESS_TOKEN_TYPE = 'Bearer';
export const ACCESS_TOKEN_TTL_SECONDS = 600;
export const REFRESH_TOKEN_BYTES = 32;
export const PASSWORD_HASH_OPTIONS = {
  type: 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;
