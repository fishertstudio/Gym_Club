import {
  getListIntegrationsQueryKey,
  useListIntegrations,
  type IntegrationStatusMode,
} from '@workspace/api-client-react';
import { EmptyState, LoadError, RowsSkeleton } from '@/components/feedback';
import { cn } from '@/lib/utils';
import { PageHeader } from './context';

const MODE: Record<IntegrationStatusMode, { label: string; className: string }> = {
  live: { label: 'En producción', className: 'text-ok before:bg-ok' },
  mock: { label: 'Simulada', className: 'text-warn before:bg-warn' },
  disabled: {
    label: 'Desactivada',
    className: 'text-muted-foreground before:bg-muted-foreground',
  },
};

export default function Integraciones() {
  const query = useListIntegrations({ query: { queryKey: getListIntegrationsQueryKey() } });
  return (
    <>
      <PageHeader
        title="Integraciones"
        description="Vista de consulta. El modo se define con las variables de entorno del servidor."
      />
      {query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <RowsSkeleton rows={4} />
      ) : query.data.length === 0 ? (
        <EmptyState title="Sin integraciones">
          <p>El servidor no reporta integraciones.</p>
        </EmptyState>
      ) : (
        <ul className="border-t border-border">
          {query.data.map((item) => {
            const mode = MODE[item.mode];
            return (
              <li
                key={item.id}
                className="grid gap-x-10 gap-y-4 border-b border-border py-6 lg:grid-cols-[1.4fr_1fr]"
                data-testid={`row-integration-${item.id}`}
              >
                <div>
                  <h2 className="font-display text-2xl font-bold leading-tight tracking-tight">
                    {item.name}
                  </h2>
                  <p
                    className={cn(
                      'mt-1 inline-flex items-center gap-2 text-sm font-semibold before:size-2 before:rounded-[1px]',
                      mode.className,
                    )}
                    data-testid={`status-integration-${item.id}`}
                  >
                    {mode.label}
                  </p>
                  <p className="mt-2 max-w-prose text-muted-foreground">{item.description}</p>
                </div>
                {item.envVars.length ? (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Variables de entorno</h3>
                    <ul className="space-y-1.5">
                      {item.envVars.map((name) => (
                        <li key={name}>
                          <code className="inline-block break-all rounded-[3px] bg-card px-2 py-1 font-mono text-sm">
                            {name}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
