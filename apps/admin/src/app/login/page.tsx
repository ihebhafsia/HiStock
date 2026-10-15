import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/login-form';

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-mint-50 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.8fr)]">
      <section className="flex min-h-[35vh] flex-col justify-between bg-ink-950 px-7 py-8 text-white sm:px-12 lg:min-h-screen lg:px-16 lg:py-12">
        <p className="text-sm font-black uppercase tracking-[0.2em] text-emerald-300">HiStock</p>
        <div className="max-w-xl py-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
            Business admin
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">
            Your workspace, securely connected.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-slate-300">
            Sign in with the account you use for HiStock.
          </p>
        </div>
        <p className="text-xs text-slate-400">Authentication is handled by the HiStock API.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-xl shadow-emerald-950/5 sm:p-9">
          <h2 className="text-2xl font-bold text-ink-950">Sign in</h2>
          <p className="mt-2 text-sm leading-6 text-ink-500">
            Continue to your HiStock admin workspace.
          </p>
          <Suspense
            fallback={
              <div
                aria-label="Loading sign-in form"
                className="mt-8 h-56 animate-pulse rounded-xl bg-slate-100"
              />
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
