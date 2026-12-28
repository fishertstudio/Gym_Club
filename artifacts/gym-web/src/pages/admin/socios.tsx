import { useEffect, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Search } from 'lucide-react';
import { useLocation, useSearch } from 'wouter';
import {
  getGetDashboardQueryKey,
  getListMembersQueryKey,
  useCreateMember,
  useExportMembers,
  useListMembers,
  useListPlans,
  type AccessCode,
  type MemberSource,
  type MemberStatus,
} from '@workspace/api-client-react';
import {
  AccessCodeReveal,
  EmptyState,
  LoadError,
  Pagination,
  RowsSkeleton,
  StatusBadge,
} from '@/components/feedback';
import { BranchOptions, NativeSelect } from '@/components/fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  SOURCE_LABEL,
  STATUS_LABEL,
  downloadCsv,
  formatDate,
  formatNumber,
  readError,
} from '@/lib/format';
import { useSite } from '@/lib/site';
import { cn } from '@/lib/utils';
import { PageHeader, useAdmin } from './context';
import { MemberDetail } from './member-detail';
import { MemberForm } from './member-form';

const EMPTY = { planId: '', branchId: '', status: '', source: '' };

function CreateMemberDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const create = useCreateMember();
  const [code, setCode] = useState<AccessCode | null>(null);
  const close = () => {
    setCode(null);
    create.reset();
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent
        className="max-w-2xl"
        // El código se muestra una sola vez: evita cerrarlo por accidente.
        onInteractOutside={(e) => e.preventDefault()}
        data-testid="dialog-create-member"
      >
        <DialogTitle>{code ? 'Socio creado' : 'Nuevo socio'}</DialogTitle>
        <DialogDescription className="mb-2 text-base">
          {code
            ? 'Entrega estos datos al socio para que entre a su cuenta.'
            : 'Al guardar se genera un código de acceso que verás una sola vez.'}
        </DialogDescription>
        {code ? (
          <>
            <AccessCodeReveal {...code} />
            <Button className="justify-self-end" onClick={close} data-testid="button-close-code">
              Ya lo entregué
            </Button>
          </>
        ) : (
          <MemberForm
            pending={create.isPending}
            error={create.error}
            onCancel={close}
            onSubmit={(data) =>
              create.mutate(
                { data },
                {
                  onSuccess: (result) => {
                    setCode(result);
                    void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
                    void queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
                  },
                },
              )
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Socios() {
  const admin = useAdmin();
  const { site } = useSite();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const rawId = Number(new URLSearchParams(useSearch()).get('socio'));
  const detailId = Number.isInteger(rawId) && rawId > 0 ? rawId : null;
  const plans = useListPlans();
  const exporter = useExportMembers();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const next = text.trim();
    if (next === q) return;
    const timer = setTimeout(() => {
      setQ(next);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [text, q]);

  const active = {
    q: q || undefined,
    planId: filters.planId || undefined,
    branchId: filters.branchId || undefined,
    status: (filters.status || undefined) as MemberStatus | undefined,
    source: (filters.source || undefined) as MemberSource | undefined,
  };
  const params = { ...active, page, pageSize: 20 };
  const members = useListMembers(params, {
    query: { queryKey: getListMembersQueryKey(params), placeholderData: keepPreviousData },
  });
  const data = members.data;
  const filtered = !!q || Object.values(filters).some(Boolean);

  const setFilter = (key: keyof typeof EMPTY, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const planName = (id: string) => plans.data?.find((p) => p.id === id)?.name ?? id;
  const branchName = (id: string) => site.branches.find((b) => b.id === id)?.name ?? id;
  const openDetail = (id: number) => navigate(`/admin/socios?socio=${id}`);

  const runExport = () =>
    exporter.mutate(
      { data: active },
      {
        onSuccess: (file) => {
          downloadCsv(file.filename, file.csv);
          toast({ title: `${formatNumber(file.rows)} socios exportados` });
        },
        onError: (error) =>
          toast({
            variant: 'destructive',
            title: 'No se pudo exportar',
            description: readError(error).message,
          }),
      },
    );

  return (
    <>
      <PageHeader
        title="Socios"
        description={
          data?.piiMasked ? 'Vista de consulta con los datos personales ocultos.' : undefined
        }
      >
        {admin.role === 'super_admin' ? (
          <Button
            variant="outline"
            onClick={runExport}
            disabled={exporter.isPending}
            data-testid="button-export-csv"
          >
            <Download /> {exporter.isPending ? 'Exportando' : 'Exportar CSV'}
          </Button>
        ) : null}
        {admin.role !== 'readonly_analyst' ? (
          <Button onClick={() => setCreating(true)} data-testid="button-create-member">
            <Plus /> Nuevo socio
          </Button>
        ) : null}
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-2 xl:grid-cols-[1.8fr_repeat(4,1fr)]">
        <div className="relative col-span-2 xl:col-span-1">
          <Search
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
            placeholder="Buscar socio"
            aria-label="Buscar socio"
            className="pl-9"
            data-testid="input-search-members"
          />
        </div>
        <NativeSelect
          aria-label="Filtrar por estado"
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          data-testid="select-filter-status"
        >
          <option value="">Todo estado</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por plan"
          value={filters.planId}
          onChange={(e) => setFilter('planId', e.target.value)}
          data-testid="select-filter-plan"
        >
          <option value="">Todo plan</option>
          {plans.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por sede"
          value={filters.branchId}
          onChange={(e) => setFilter('branchId', e.target.value)}
          data-testid="select-filter-branch"
        >
          <option value="">Toda sede</option>
          <BranchOptions branches={site.branches} />
        </NativeSelect>
        <NativeSelect
          aria-label="Filtrar por origen"
          value={filters.source}
          onChange={(e) => setFilter('source', e.target.value)}
          data-testid="select-filter-source"
        >
          <option value="">Todo origen</option>
          {Object.entries(SOURCE_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </NativeSelect>
      </div>

      {members.isError ? (
        <LoadError error={members.error} onRetry={() => void members.refetch()} />
      ) : !data ? (
        <RowsSkeleton rows={8} />
      ) : data.items.length === 0 ? (
        <EmptyState title={filtered ? 'Ningún socio coincide' : 'Aún no hay socios'}>
          {filtered ? (
            <>
              <p>Prueba con otra búsqueda o quita los filtros.</p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setText('');
                  setQ('');
                  setFilters(EMPTY);
                  setPage(1);
                }}
                data-testid="button-clear-filters"
              >
                Quitar filtros
              </Button>
            </>
          ) : (
            <p>Los registros de la web y los manuales aparecerán aquí.</p>
          )}
        </EmptyState>
      ) : (
        <div className={cn('transition-opacity', members.isPlaceholderData && 'opacity-60')}>
          <div className="hidden overflow-x-auto rounded-md border border-border md:block">
            <table className="w-full text-left text-[0.9375rem]">
              <thead className="bg-card text-sm text-muted-foreground">
                <tr>
                  {['Socio', 'Contacto', 'Plan y sede', 'Estado', 'Origen', 'Registro'].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => openDetail(m.id)}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-card"
                    data-testid={`row-member-${m.id}`}
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="text-left font-semibold hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(m.id);
                        }}
                        data-testid={`button-member-${m.id}`}
                      >
                        {m.fullName}
                      </button>
                      <span className="block font-mono text-sm text-muted-foreground">
                        {m.memberCode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {m.email}
                      <span className="block text-sm tabular-nums text-muted-foreground">
                        {m.phone}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {planName(m.planId)}
                      <span className="block text-sm text-muted-foreground">
                        {branchName(m.branchId)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {SOURCE_LABEL[m.source]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                      {formatDate(m.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="border-t border-border md:hidden">
            {data.items.map((m) => (
              <li key={m.id} className="border-b border-border">
                <button
                  type="button"
                  className="w-full py-4 text-left"
                  onClick={() => openDetail(m.id)}
                  data-testid={`card-member-${m.id}`}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-semibold">{m.fullName}</span>
                    <StatusBadge status={m.status} />
                  </span>
                  <span className="mt-1 block font-mono text-sm text-muted-foreground">
                    {m.memberCode}
                  </span>
                  <span className="mt-1 block text-sm">
                    {planName(m.planId)}, {branchName(m.branchId)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={setPage}
            noun={data.total === 1 ? 'socio' : 'socios'}
          />
        </div>
      )}

      <CreateMemberDialog open={creating} onClose={() => setCreating(false)} />
      <MemberDetail id={detailId} onClose={() => navigate('/admin/socios')} />
    </>
  );
}
