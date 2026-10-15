import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';

const apiOrigin = (process.env.API_ORIGIN ?? 'http://127.0.0.1:3001').replace(/\/$/, '');

type RefreshResult = Readonly<{ ok: boolean; cookies: string[] }>;
const refreshOperations = new Map<string, Promise<RefreshResult>>();

function redirectNoStore(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

function refreshOnce(
  refreshToken: string,
  cookieHeader: string,
  csrfToken: string,
  origin: string,
): Promise<RefreshResult> {
  const key = createHash('sha256').update(refreshToken).digest('hex');
  const inFlight = refreshOperations.get(key);
  if (inFlight) return inFlight;

  const operation = fetch(`${apiOrigin}/api/v1/auth/web/refresh`, {
    method: 'POST',
    headers: {
      cookie: cookieHeader,
      origin,
      'x-csrf-token': csrfToken,
    },
    cache: 'no-store',
  }).then((response) => ({
    ok: response.ok,
    cookies: response.headers.getSetCookie(),
  }));
  refreshOperations.set(key, operation);
  return operation.finally(() => refreshOperations.delete(key));
}

export async function GET(request: NextRequest) {
  const cookieHeader = request.headers.get('cookie') ?? '';
  const csrfToken = request.cookies.get('histock_csrf')?.value;
  const refreshToken = request.cookies.get('histock_refresh')?.value;
  const returnTo = request.nextUrl.searchParams.get('returnTo') ?? '/';
  const destination = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';

  if (!csrfToken || !refreshToken) {
    return redirectNoStore(new URL('/login?reason=session', request.url));
  }

  let result: RefreshResult;
  try {
    result = await refreshOnce(refreshToken, cookieHeader, csrfToken, request.nextUrl.origin);
  } catch {
    return redirectNoStore(new URL('/login?reason=service', request.url));
  }

  if (!result.ok) {
    return redirectNoStore(new URL('/login?reason=session', request.url));
  }

  const response = redirectNoStore(new URL(destination, request.url));
  for (const cookie of result.cookies) {
    response.headers.append('set-cookie', cookie);
  }
  return response;
}
