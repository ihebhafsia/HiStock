'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

type ViewState = 'verifying' | 'verified' | 'invalid' | 'service-error';

export function EmailVerification() {
  const [state, setState] = useState<ViewState>('verifying');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) {
      queueMicrotask(() => setState('invalid'));
      return;
    }

    void fetch('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then((response) => {
        setState(response.ok ? 'verified' : 'invalid');
      })
      .catch(() => setState('service-error'));
  }, []);

  const message = {
    verifying: 'Verifying your email…',
    verified: 'Your email is verified. You can sign in now.',
    invalid: 'This verification link is invalid or expired.',
    'service-error': 'The authentication service could not be reached.',
  }[state];

  return (
    <section className="w-full max-w-md rounded-2xl border border-emerald-950/10 bg-white p-7 shadow-xl shadow-emerald-950/5">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-mint-700">HiStock</p>
      <h1 className="mt-4 text-2xl font-bold text-ink-950">Email verification</h1>
      <p className="mt-4 text-sm leading-6 text-ink-600" role="status">
        {message}
      </p>
      {state === 'verified' && (
        <Link
          className="focus-ring mt-6 inline-flex min-h-11 items-center rounded-lg bg-ink-950 px-4 text-sm font-bold text-white"
          href="/login"
        >
          Continue to sign in
        </Link>
      )}
    </section>
  );
}
