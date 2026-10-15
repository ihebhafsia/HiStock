import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';

import {
  BoxIcon,
  CartIcon,
  ChartIcon,
  LayersIcon,
  MenuIcon,
  OverviewIcon,
  ReceiptIcon,
  SettingsIcon,
  type IconProps,
} from '@/components/icons';
import type { AdminUser } from '@/lib/server-auth';
import { LogoutButton } from '@/components/auth/logout-button';

type NavigationItem = Readonly<{
  label: string;
  icon: ComponentType<IconProps>;
  available?: boolean;
  href?: string;
}>;

const navigation: readonly NavigationItem[] = [
  { label: 'Overview', icon: OverviewIcon, available: true, href: '/' },
  { label: 'Organizations', icon: SettingsIcon, available: true, href: '/organizations' },
  { label: 'Products', icon: BoxIcon, available: true, href: '/products' },
  { label: 'Inventory', icon: LayersIcon },
  { label: 'Sales', icon: ReceiptIcon },
  { label: 'Purchases', icon: CartIcon },
  { label: 'Reports', icon: ChartIcon },
  { label: 'Settings', icon: SettingsIcon },
];

type AdminShellProps = Readonly<{
  children: ReactNode;
  user: AdminUser;
  activeHref?: string;
}>;

function Brand() {
  return (
    <Link className="focus-ring inline-flex items-center gap-3 rounded-xl" href="/">
      <span className="grid size-10 place-items-center rounded-xl bg-ink-950 text-sm font-black tracking-tight text-white shadow-lg shadow-emerald-950/15">
        H
      </span>
      <span>
        <span className="block text-[1.05rem] font-bold tracking-[-0.035em] text-ink-950">
          HiStock
        </span>
        <span className="block text-[0.67rem] font-semibold uppercase tracking-[0.18em] text-ink-500">
          Business admin
        </span>
      </span>
    </Link>
  );
}

type NavigationProps = Readonly<{
  compact?: boolean;
  activeHref: string;
}>;

function Navigation({ compact = false, activeHref }: NavigationProps) {
  return (
    <nav aria-label="Primary navigation" className={compact ? '' : 'mt-9'}>
      <p className="px-3 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-ink-500">
        Workspace
      </p>
      <ul className="mt-3 space-y-1">
        {navigation.map(({ available, href, icon: Icon, label }) => (
          <li key={label}>
            {available ? (
              <Link
                aria-current={href === activeHref ? 'page' : undefined}
                className={`focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${href === activeHref ? 'bg-mint-50 text-mint-700' : 'text-ink-500 hover:bg-slate-50'}`}
                href={href ?? '/'}
              >
                <Icon className="size-5" />
                {label}
                {href === activeHref && (
                  <span className="ml-auto size-1.5 rounded-full bg-mint-500" />
                )}
              </Link>
            ) : (
              <div
                aria-disabled="true"
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-500"
                title={`${label} is planned for a later phase`}
              >
                <Icon className="size-5" />
                {label}
                <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wider text-slate-500">
                  Soon
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function MobileHeader({ activeHref }: { activeHref: string }) {
  return (
    <header className="surface sticky top-0 z-20 flex h-16 items-center justify-between border-x-0 border-t-0 px-4 lg:hidden">
      <Brand />
      <details className="group relative">
        <summary
          aria-label="Open navigation menu"
          className="focus-ring grid size-11 cursor-pointer list-none place-items-center rounded-xl border border-slate-200 bg-white text-ink-700 [&::-webkit-details-marker]:hidden"
        >
          <MenuIcon className="size-5" />
        </summary>
        <div className="surface absolute right-0 top-12 w-[min(19rem,calc(100vw-2rem))] rounded-2xl p-4">
          <Navigation compact activeHref={activeHref} />
        </div>
      </details>
    </header>
  );
}

export function AdminShell({ children, user, activeHref = '/' }: AdminShellProps) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-emerald-950/8 bg-white/80 px-5 py-6 backdrop-blur-xl lg:sticky lg:top-0 lg:block lg:h-screen">
        <Brand />
        <Navigation activeHref={activeHref} />
        <div className="absolute inset-x-5 bottom-6 rounded-2xl border border-emerald-950/8 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-500">Phase 1</p>
          <p className="mt-1.5 text-sm font-semibold text-ink-950">Signed in as {user.fullName}</p>
          <p className="mt-1 text-xs leading-5 text-ink-500">{user.email}</p>
          <div className="mt-4">
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <MobileHeader activeHref={activeHref} />
        <main className="mx-auto w-full max-w-[92rem] px-4 py-7 sm:px-6 sm:py-9 lg:px-10 xl:px-12">
          {children}
        </main>
      </div>
    </div>
  );
}
