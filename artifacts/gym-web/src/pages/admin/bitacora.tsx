import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { Link2, Link2Off } from 'lucide-react';
import {
  getListAuditLogQueryKey,
  useListAuditLog,
  type AuditEntrySeverity,
} from '@workspace/api-client-react';
import { EmptyState, LoadError, Pagination, RowsSkeleton } from '@/components/feedback';
import { SEVERITY_LABEL, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PageHeader } from './context';
import { SeverityBadge } from './severity-badge';

const FILTERS: (AuditEntrySeverity | '')[] = ['', 'info', 'warning', 'critical'];

export default function Bitacora() {
  const [severity, setSeverity] = useState<AuditEntrySeverity | ''>('');
  const [page, setPage] = useState(1);
  const params = { severity: severity || undefined, page };
  const log = useListAuditLog(params, {
    query: { queryKey: getListAuditLogQueryKey(params), placeholderData: keepPreviousData },
  });
  const data = log.data;

  return (
    <>
      <PageHeader title="Bitácora" description="Cada acción del portal queda encadenada a la anterior." />

      {data ? (
        <div
          role="status"
          className={cn(
            'mb-7 flex gap-4 rounded-md border p-5',
            data.chainValid
              ? 'border-ok/50 bg-ok/10'
              : 'border-destructive bg-destructive/15',
          )}
          data-testid="status-chain"
        >
          {data.chainValid ? (
            <Link2 className="size-6 shrink-0 text-ok" />
          ) : (
            <Link2Off className="size-6 shrink-0 text-destructive" />
          )}
          <div>
            <p className="font-semibold">
              {data.chainValid ? 'Cadena íntegra' : 'La cadena está rota'}
            </p>
            <p className="text-sm text-muted-foreground">
              {data.chainValid
                ? 'Ningún registro ha sido alterado ni eliminado.'
                : 'Al menos un registro fue alterado o eliminado. Revisa el caso de inmediato.'}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filtrar por severidad">
        {FILTERS.map((f) => (
          <button
            key={f || 'todas'}
            type="button"
            aria-pressed={severity === f}
            onClick={() => {
              setSeverity(f);
              setPage(1);
            }}
            className={cn(
              'min-h-11 rounded-md border px-4 text-sm font-semibold transition-colors',
              severity === f
                ? 'border-foreground bg-foreground text-background'
                : 'border-input hover:border-foreground',
            )}
            data-testid={`button-severity-${f || 'todas'}`}
          >
            {f ? SEVERITY_LABEL[f] : 'Todas'}
          </button>
        ))}
      </div>

      {log.isError ? (
        <LoadError error={log.error} onRetry={() => void log.refetch()} />
      ) : !data ? (
        <RowsSkeleton rows={8} />
      ) : data.items.length === 0 ? (
        <EmptyState title="Sin registros">
          <p>No hay eventos con esta severidad.</p>
        </EmptyState>
      ) : (
        <div className={cn('transition-opacity', log.isPlaceholderData && 'opacity-60')}>
          <ul className="border-t border-border">
            {data.items.map((e) => (
              <li
                key={e.id}
                className="grid gap-x-6 gap-y-1.5 border-b border-border py-4 lg:grid-cols-[9rem_1fr_15rem]"
                data-testid={`row-audit-${e.id}`}
              >
                <SeverityBadge severity={e.severity} />
                <div className="min-w-0">
                  <p className="break-words font-mono text-sm">{e.action}</p>
                  <p className="mt-1 break-words text-[0.9375rem]">{e.detail}</p>
                </div>
                <div className="min-w-0 text-sm text-muted-foreground lg:text-right">
                  <time className="tabular-nums">{formatDateTime(e.createdAt)}</time>
                  <p className="break-all">{e.actor}</p>
                  <p className="break-all font-mono text-xs">{e.ip}</p>
                </div>
              </li>
            ))}
          </ul>
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={setPage}
            noun={data.total === 1 ? 'registro' : 'registros'}
          />
        </div>
      )}
    </>
  );
}
