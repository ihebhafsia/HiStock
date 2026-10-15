'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export function AcceptInvitation({ initialToken }: { initialToken: string }) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || token.length < 32) return;
    setPending(true);
    setError(null);
    try {
      const csrfPair = document.cookie.split('; ').find((part) => part.startsWith('histock_csrf='));
      const csrf = csrfPair ? decodeURIComponent(csrfPair.slice('histock_csrf='.length)) : '';
      const response = await fetch('/api/v1/invitations/accept', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          'x-csrf-token': csrf,
          'Idempotency-Key': `accept-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({ token }),
      });
      const body = (await response.json()) as {
        organizationId?: string;
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(body.error?.message ?? 'Could not accept invitation.');
      setToken('');
      router.replace('/organizations');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not accept invitation.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl">
      <div className="surface rounded-3xl p-6 sm:p-8">
        <h1 className="text-3xl font-bold text-ink-950">Join your team</h1>
        <p className="mt-2 text-sm text-ink-500">
          Sign in with the email address that received this invitation.
        </p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-semibold">
            Invitation token
            <input
              className="focus-ring mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
              maxLength={256}
              minLength={32}
              onChange={(event) => setToken(event.target.value)}
              required
              value={token}
            />
          </label>
          {error && (
            <p className="text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}
          <button
            className="focus-ring min-h-11 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white disabled:opacity-50"
            disabled={pending}
            type="submit"
          >
            {pending ? 'Accepting…' : 'Accept invitation'}
          </button>
        </form>
      </div>
    </main>
  );
}
