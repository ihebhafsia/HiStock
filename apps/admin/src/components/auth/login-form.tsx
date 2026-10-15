'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';

type ApiError = Readonly<{ error?: { message?: string } }>;

function safeReturnTo(value: string | null): string {
  if (!value) return '/';
  try {
    const destination = new URL(value, window.location.origin);
    return destination.origin === window.location.origin
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : '/';
  } catch {
    return '/';
  }
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage(null);
    setVerificationRequired(false);

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/v1/auth/web/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
          deviceLabel: 'HiStock Admin',
          platform: 'web',
        }),
      });
      const payload = (await response.json()) as ApiError & {
        verificationRequired?: boolean;
      };
      if (!response.ok) {
        setMessage(
          payload.error?.message ?? 'Unable to sign in. Check your details and try again.',
        );
        return;
      }
      if (payload.verificationRequired) {
        setVerificationRequired(true);
        setMessage(
          'Verify your email before signing in. Check your inbox for the verification link.',
        );
        return;
      }
      router.replace(safeReturnTo(searchParams.get('redirect')));
      router.refresh();
    } catch {
      setMessage('The authentication service could not be reached. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mt-8 space-y-5" onSubmit={submit}>
      {searchParams.get('reason') && (
        <p
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="status"
        >
          Your session ended. Sign in again to continue.
        </p>
      )}
      <label className="block space-y-2 text-sm font-semibold text-ink-800">
        <span>Email address</span>
        <input
          autoComplete="username"
          className="focus-ring min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-normal text-ink-950"
          name="email"
          required
          maxLength={254}
          type="email"
        />
      </label>
      <label className="block space-y-2 text-sm font-semibold text-ink-800">
        <span>Password</span>
        <span className="flex min-h-12 rounded-xl border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-emerald-700">
          <input
            autoComplete="current-password"
            className="min-w-0 flex-1 rounded-xl bg-transparent px-4 text-base font-normal text-ink-950 outline-none"
            name="password"
            required
            maxLength={128}
            type={showPassword ? 'text' : 'password'}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="focus-ring mr-1 self-center rounded-lg px-3 py-2 text-xs font-bold text-mint-700"
            onClick={() => setShowPassword((current) => !current)}
            type="button"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </span>
      </label>
      {message && (
        <p
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role={verificationRequired ? 'status' : 'alert'}
        >
          {message}
        </p>
      )}
      <button
        className="focus-ring min-h-12 w-full rounded-xl bg-ink-950 px-5 text-sm font-bold text-white transition hover:bg-mint-700 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
