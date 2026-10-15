'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

function readCsrfCookie(): string | undefined {
  const entry = document.cookie
    .split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith('histock_csrf='));
  return entry ? decodeURIComponent(entry.slice('histock_csrf='.length)) : undefined;
}

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    if (pending) return;
    setPending(true);
    try {
      const csrfToken = readCsrfCookie();
      await fetch('/api/v1/auth/web/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfToken ? { 'x-csrf-token': csrfToken } : {},
      });
    } finally {
      router.replace('/login');
      router.refresh();
      setPending(false);
    }
  }

  return (
    <button
      className="focus-ring min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-ink-700 hover:bg-slate-50 disabled:opacity-60"
      disabled={pending}
      onClick={logout}
      type="button"
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
