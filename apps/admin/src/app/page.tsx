import { AdminShell } from '@/components/admin-shell';
import { HealthStatus } from '@/components/health-status';
import { ArrowIcon, BoxIcon, LayersIcon } from '@/components/icons';
import { requireAdminUser } from '@/lib/server-auth';

const foundationItems = [
  {
    title: 'Admin shell',
    description: 'Responsive navigation and accessible workspace structure.',
    status: 'Ready',
  },
  {
    title: 'API connectivity',
    description: 'Same-origin proxy with a live health status check.',
    status: 'Live check',
  },
  {
    title: 'Business modules',
    description: 'Authentication, catalog, and inventory arrive in later phases.',
    status: 'Planned',
  },
] as const;

const plannedModules = [
  {
    title: 'Product catalog',
    phase: 'Phase 4',
    description: 'Categories, products, variants, SKUs, and barcodes.',
    icon: BoxIcon,
  },
  {
    title: 'Inventory engine',
    phase: 'Phase 5',
    description: 'Immutable movements and reliable stock balances.',
    icon: LayersIcon,
  },
] as const;

export default async function HomePage() {
  const user = await requireAdminUser();

  return (
    <AdminShell user={user}>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-mint-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-mint-700">
            <span className="size-1.5 rounded-full bg-mint-500" />
            Foundation active
          </div>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-[-0.045em] text-ink-950 sm:text-4xl">
            Your business workspace starts here.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-500 sm:text-base">
            HiStock Admin is built on the production architecture without placeholder sales, stock,
            or customer data.
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm text-ink-500">
          <span className="grid size-10 place-items-center rounded-full bg-ink-950 font-bold text-white">
            OW
          </span>
          <span>
            <span className="block font-semibold text-ink-950">Owner workspace</span>
            <span className="block text-xs">Phase 1 environment</span>
          </span>
        </div>
      </header>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.75fr)]">
        <div className="space-y-6">
          <HealthStatus />

          <section
            aria-labelledby="workspace-state-title"
            className="surface relative overflow-hidden rounded-3xl p-6 sm:p-8"
          >
            <div className="absolute -right-16 -top-20 size-56 rounded-full border-[2.5rem] border-mint-50" />
            <div className="relative max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-mint-700">
                Clean starting point
              </p>
              <h2
                className="mt-2 text-2xl font-bold tracking-[-0.035em] text-ink-950"
                id="workspace-state-title"
              >
                No operational data yet
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-500">
                This is intentional. Products, stock, sales, and reports will appear only after
                their secured backend workflows are complete.
              </p>
              <div className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-mint-700">
                Foundation before features
                <ArrowIcon className="size-4" />
              </div>
            </div>
          </section>
        </div>

        <aside aria-labelledby="foundation-title" className="surface h-fit rounded-3xl p-5 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-500">Readiness</p>
          <h2
            className="mt-1 text-xl font-bold tracking-[-0.03em] text-ink-950"
            id="foundation-title"
          >
            Foundation status
          </h2>
          <ul className="mt-6 space-y-5">
            {foundationItems.map((item, index) => (
              <li className="flex gap-3" key={item.title}>
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-mint-50 text-xs font-bold text-mint-700">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-ink-950">{item.title}</p>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[0.62rem] font-bold uppercase tracking-wider text-slate-600">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-ink-500">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section aria-labelledby="planned-modules-title" className="mt-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-500">Roadmap</p>
            <h2
              className="mt-1 text-xl font-bold tracking-[-0.03em] text-ink-950"
              id="planned-modules-title"
            >
              Next business foundations
            </h2>
          </div>
          <span className="hidden text-xs font-medium text-ink-500 sm:block">
            Planned - not yet active
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {plannedModules.map(({ description, icon: Icon, phase, title }) => (
            <article className="surface rounded-2xl p-5" key={title}>
              <div className="flex items-start gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-ink-700">
                  <Icon className="size-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold tracking-[-0.02em] text-ink-950">{title}</h3>
                    <span className="rounded-full bg-mint-50 px-2 py-1 text-[0.62rem] font-bold uppercase tracking-wider text-mint-700">
                      {phase}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink-500">{description}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </AdminShell>
  );
}
