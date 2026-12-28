import { ArrowRight } from 'lucide-react';
import { Link } from 'wouter';
import {
  getGetDashboardQueryKey,
  useGetDashboard,
  type CountItem,
} from '@workspace/api-client-react';
import { LoadError, StatusBadge } from '@/components/feedback';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PageHeader, useAdmin } from './context';
import { SeverityBadge } from './severity-badge';

const STATUS_BAR: Record<string, string> = {
  activo: 'bg-ok',
  pendiente_pago: 'bg-warn',
  suspendido: 'bg-destructive',
};

function Breakdown({ title, items, total }: { title: string; items: CountItem[]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section>
      <h2 className="mb-4 font-display text-xl font-bold tracking-tight">{title}</h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground">Sin registros todavía.</p>
      ) : (
        <ul className="space-y-3.5">
          {items.map((item) => (
            <li key={item.key} data-testid={`text-count-${item.key}`}>
              <div className="flex justify-between gap-4 text-sm">
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  {formatNumber(item.count)}
                  <span className="ml-2 inline-block w-10 text-right text-muted-foreground">
                    {total ? Math.round((item.count / total) * 100) : 0}%
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-[2px] bg-muted" aria-hidden="true">
                <div
                  className={cn('h-full origin-left', STATUS_BAR[item.key] ?? 'bg-chart-2')}
                  style={{ transform: `scaleX(${item.count / max})` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard() {
  const admin = useAdmin();
  const query = useGetDashboard({
    query: { queryKey: getGetDashboardQueryKey(), refetchInterval: 60_000 },
  });
  const data = query.data;

  if (!data) {
    return (
      <>
        <PageHeader title="Resumen" />
        {query.isError ? (
          <LoadError error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className="space-y-8" aria-busy="true">
            <Skeleton className="h-32" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        )}
      </>
    );
  }

  const showAlerts = admin.role !== 'reception_admin';
  return (
    <>
      <PageHeader title="Resumen" />
      <dl className="grid overflow-hidden rounded-md border border-border sm:grid-cols-[1.6fr_1fr_1fr]">
        <div className="bg-primary p-6 text-primary-foreground sm:p-7">
          <dt className="font-semibold">Socios registrados</dt>
          <dd
            className="mt-3 font-display text-6xl font-extrabold leading-none tracking-tight tabular-nums sm:text-7xl"
            data-testid="text-total-members"
          >
            {formatNumber(data.totalMembers)}
          </dd>
        </div>
        {[
          { label: 'Nuevos hoy', value: data.newToday, id: 'today' },
          { label: 'Nuevos esta semana', value: data.newThisWeek, id: 'week' },
        ].map((m) => (
          <div
            key={m.id}
            className="flex flex-col justify-between border-t border-border bg-card p-6 sm:border-l sm:border-t-0 sm:p-7"
          >
            <dt className="text-muted-foreground">{m.label}</dt>
            <dd
              className="mt-3 font-display text-5xl font-bold leading-none tabular-nums"
              data-testid={`text-new-${m.id}`}
            >
              {formatNumber(m.value)}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-x-14 gap-y-10 md:grid-cols-2">
        <Breakdown title="Por estado" items={data.byStatus} total={data.totalMembers} />
        <Breakdown title="Por origen" items={data.bySource} total={data.totalMembers} />
        <Breakdown title="Por plan" items={data.byPlan} total={data.totalMembers} />
        <Breakdown title="Por sede" items={data.byBranch} total={data.totalMembers} />
      </div>

      <div className={cn('mt-12 grid gap-12', showAlerts && 'xl:grid-cols-[1.4fr_1fr]')}>
        <section>
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold tracking-tight">Socios recientes</h2>
            <Link
              href="/admin/socios"
              className="flex items-center gap-1.5 py-2 text-sm font-semibold hover:underline"
              data-testid="link-all-members"
            >
              Ver todos <ArrowRight className="size-4" />
            </Link>
          </div>
          {data.recentMembers.length === 0 ? (
            <p className="border-y border-border py-8 text-muted-foreground">
              Los nuevos registros aparecerán aquí.
            </p>
          ) : (
            <ul className="border-t border-border">
              {data.recentMembers.map((m) => (
                <li key={m.id} className="border-b border-border">
                  <Link
                    href={`/admin/socios?socio=${m.id}`}
                    className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-2 py-3.5 transition-colors hover:bg-card"
                    data-testid={`link-recent-member-${m.id}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{m.fullName}</span>
                      <span className="font-mono text-sm text-muted-foreground">{m.memberCode}</span>
                    </span>
                    <span className="text-right">
                      <StatusBadge status={m.status} />
                      <span className="block text-sm text-muted-foreground">
                        {formatDateTime(m.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {showAlerts ? (
          <section>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-bold tracking-tight">Alertas de seguridad</h2>
              <Link
                href="/admin/bitacora"
                className="flex items-center gap-1.5 py-2 text-sm font-semibold hover:underline"
                data-testid="link-audit"
              >
                Bitácora <ArrowRight className="size-4" />
              </Link>
            </div>
            {data.securityAlerts.length === 0 ? (
              <p className="border-y border-border py-8 text-muted-foreground">
                No hay alertas pendientes de revisar.
              </p>
            ) : (
              <ul className="border-t border-border">
                {data.securityAlerts.map((a) => (
                  <li key={a.id} className="border-b border-border py-3.5" data-testid={`row-alert-${a.id}`}>
                    <div className="flex justify-between gap-4">
                      <SeverityBadge severity={a.severity} />
                      <time className="text-sm text-muted-foreground">
                        {formatDateTime(a.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1.5 break-words text-sm">{a.detail}</p>
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                      {a.actor}, {a.ip}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </>
  );
}
