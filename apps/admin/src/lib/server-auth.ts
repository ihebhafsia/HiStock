import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export type AdminUser = Readonly<{
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  status: string;
}>;

const apiOrigin = (process.env.API_ORIGIN ?? 'http://127.0.0.1:3001').replace(/\/$/, '');

export async function requireAdminUser(returnTo = '/'): Promise<AdminUser> {
  const cookieHeader = (await cookies()).toString();
  if (!cookieHeader.includes('histock_access=') && !cookieHeader.includes('histock_refresh=')) {
    redirect(`/login?redirect=${encodeURIComponent(returnTo)}`);
  }

  const response = await fetch(`${apiOrigin}/api/v1/auth/me`, {
    headers: { cookie: cookieHeader },
    cache: 'no-store',
  });
  if (response.status === 401) {
    redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  }
  if (!response.ok) {
    throw new Error('The HiStock authentication service is unavailable.');
  }
  return (await response.json()) as AdminUser;
}
