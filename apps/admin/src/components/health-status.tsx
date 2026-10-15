'use client';

import { useQuery } from '@tanstack/react-query';

import { PulseIcon } from '@/components/icons';

type HealthResult = Readonly<{
  reportedStatus: string | null;
  service: string | null;
}>;

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

async function fetchHealth(signal: AbortSignal): Promise<HealthResult> {
  const response = await fetch('/api/v1/health', {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Health endpoint returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  const health =
    typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};

  return {
    reportedStatus: readString(health.status),
    service: readString(health.service),
  };
}

function formatCheckedAt(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(timestamp));
}

export function HealthStatus() {
  const { data, dataUpdatedAt, error, isFetching, isPending, refetch } = useQuery({
    queryKey: ['api-health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    refetchInterval: 30_000,
  });

  const normalizedStatus = data?.reportedStatus?.toLowerCase();
  const isHealthy =
    normalizedStatus === 'ok' || normalizedStatus === 'up' || normalizedStatus === 'healthy';

  let label = 'Checking';
  let detail = 'Contacting the HiStock API...';
  let indicatorClass = 'bg-amber-400';

  if (error) {
    label = 'Unavailable';
    detail = error instanceof Error ? error.message : 'The health endpoint could not be reached.';
    indicatorClass = 'bg-rose-500';
  } else if (data) {
    label = isHealthy ? 'Operational' : 'Responding';
    detail = data.reportedStatus
      ? `API reported "${data.reportedStatus}".`
      : 'The API returned a successful response.';
    indicatorClass = isHealthy ? 'bg-mint-500' : 'bg-amber-400';
  }

  return (
    <section aria-labelledby="api-health-title" className="surface overflow-hidden rounded-3xl">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint-50 text-mint-700">
            <PulseIcon className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-500">
              Live infrastructure
            </p>
            <h2
              className="mt-1 text-lg font-bold tracking-[-0.025em] text-ink-950"
              id="api-health-title"
            >
              API connection
            </h2>
          </div>
        </div>

        <div aria-live="polite" className="sm:text-right">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink-700">
            <span
              className={`size-2 rounded-full ${indicatorClass} ${isFetching ? 'animate-pulse' : ''}`}
            />
            {label}
          </div>
          {dataUpdatedAt > 0 ? (
            <p className="mt-2 text-xs text-ink-500">Checked {formatCheckedAt(dataUpdatedAt)}</p>
          ) : null}
        </div>
      </div>

      <div className="border-t border-emerald-950/8 bg-slate-50/70 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-ink-700">{detail}</p>
            <p className="mt-1 font-mono text-xs text-ink-500">
              GET /api/v1/health
              {data?.service ? ` | ${data.service}` : ''}
            </p>
          </div>
          <button
            className="focus-ring inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-ink-700 transition hover:border-mint-500 hover:text-mint-700 disabled:cursor-wait disabled:opacity-60"
            disabled={isFetching || isPending}
            onClick={() => void refetch()}
            type="button"
          >
            {isFetching ? 'Checking...' : 'Check again'}
          </button>
        </div>
      </div>
    </section>
  );
}
