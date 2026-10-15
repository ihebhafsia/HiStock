'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';

type ViewState = 'loading' | 'ready' | 'complete' | 'invalid' | 'service-error';

export function PasswordResetForm() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<ViewState>('loading');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.hash.slice(1)).get('token');
    queueMicrotask(() => {
      setToken(resetToken);
      setState(resetToken ? 'ready' : 'invalid');
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !token) return;
    setPending(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const confirmation = String(form.get('confirmation') ?? '');
    if (password.length < 12 || password.length > 128) {
      setMessage('Use a password between 12 and 128 characters.');
      setPending(false);
      return;
    }
    if (password !== confirmation) {
      setMessage('Passwords do not match.');
      setPending(false);
      return;
    }

    try {
      const response = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      if (!response.ok) {
        setState('invalid');
        setMessage('This reset link is invalid or expired.');
        return;
      }
      window.history.replaceState(null, '', window.location.pathname);
      setState('complete');
    } catch {
      setState('service-error');
      setMessage('The authentication service could not be reached.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-2xl border border-emerald-950/10 bg-white p-7 shadow-xl shadow-emerald-950/5">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-mint-700">HiStock</p>
      <h1 className="mt-4 text-2xl font-bold text-ink-950">Reset your password</h1>
      {state === 'complete' ? (
        <div>
          <p className="mt-4 text-sm leading-6 text-ink-600" role="status">
            Password reset. Sign in with your new password.
          </p>
          <Link
            className="focus-ring mt-6 inline-flex min-h-11 items-center rounded-lg bg-ink-950 px-4 text-sm font-bold text-white"
            href="/login"
          >
            Continue to sign in
          </Link>
        </div>
      ) : state === 'invalid' || state === 'service-error' ? (
        <p className="mt-4 text-sm leading-6 text-rose-700" role="alert">
          {message ?? 'This reset link is invalid or expired.'}
        </p>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block space-y-2 text-sm font-semibold text-ink-800">
            <span>New password</span>
            <input
              autoComplete="new-password"
              className="focus-ring min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-normal text-ink-950"
              name="password"
              required
              minLength={12}
              maxLength={128}
              type="password"
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold text-ink-800">
            <span>Confirm password</span>
            <input
              autoComplete="new-password"
              className="focus-ring min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-normal text-ink-950"
              name="confirmation"
              required
              minLength={12}
              maxLength={128}
              type="password"
            />
          </label>
          {message && (
            <p className="text-sm text-rose-700" role="alert">
              {message}
            </p>
          )}
          <button
            className="focus-ring min-h-12 w-full rounded-xl bg-ink-950 px-5 text-sm font-bold text-white disabled:opacity-60"
            disabled={pending || state === 'loading'}
            type="submit"
          >
            {pending ? 'Updating…' : 'Set new password'}
          </button>
        </form>
      )}
    </section>
  );
}
