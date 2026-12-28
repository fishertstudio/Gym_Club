import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil } from 'lucide-react';
import {
  getGetDashboardQueryKey,
  getGetMemberQueryKey,
  getListMembersQueryKey,
  useGetMember,
  useListPlans,
  useRegenerateAccessCode,
  useUpdateMember,
  type AccessCode,
  type MemberStatus,
  type MemberUpdate,
} from '@workspace/api-client-react';
import {
  AccessCodeReveal,
  ConfirmDialog,
  FormError,
  LoadError,
  RowsSkeleton,
  StatusBadge,
} from '@/components/feedback';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { SOURCE_LABEL, STATUS_LABEL, formatDateTime } from '@/lib/format';
import { useSite } from '@/lib/site';
import { useAdmin } from './context';
import { MemberForm } from './member-form';

export function MemberDetail({ id, onClose }: { id: number | null; onClose: () => void }) {
  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="w-full overflow-y-auto bg-card p-5 sm:max-w-xl sm:p-8"
        data-testid="panel-member-detail"
      >
        {id !== null ? (
          <DetailBody key={id} id={id} />
        ) : (
          <SheetTitle className="sr-only">Socio</SheetTitle>
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({ id }: { id: number }) {
  const admin = useAdmin();
  const canEdit = admin.role !== 'readonly_analyst';
  const { site } = useSite();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const plans = useListPlans();
  const query = useGetMember(id, { query: { queryKey: getGetMemberQueryKey(id) } });
  const update = useUpdateMember();
  const regenerate = useRegenerateAccessCode();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<'code' | 'suspend' | null>(null);
  const [code, setCode] = useState<AccessCode | null>(null);
  const member = query.data;

  const save = (data: MemberUpdate, message: string, done?: () => void) =>
    update.mutate(
      { id, data },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(getGetMemberQueryKey(id), updated);
          void queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
          toast({ title: message });
          done?.();
        },
      },
    );

  const changeStatus = (status: MemberStatus) => {
    update.reset();
    if (status === 'suspendido') setConfirm('suspend');
    else save({ status }, `Estado actualizado: ${STATUS_LABEL[status].toLowerCase()}`);
  };

  if (!member) {
    return (
      <div className="pt-10">
        <SheetTitle className="sr-only">Detalle del socio</SheetTitle>
        <SheetDescription className="sr-only">Información del socio</SheetDescription>
        {query.isError ? (
          <LoadError error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <RowsSkeleton />
        )}
      </div>
    );
  }

  const branch = site.branches.find((b) => b.id === member.branchId);
  const rows: [string, string][] = [
    ['Correo', member.email],
    ['Teléfono', member.phone],
    ['Documento', member.documentId || 'Sin registrar'],
    ['Plan', plans.data?.find((p) => p.id === member.planId)?.name ?? member.planId],
    ['Sede', branch ? `${branch.name}, ${branch.city}` : member.branchId],
    ['Objetivo', member.goal],
    ['Origen', SOURCE_LABEL[member.source]],
    ['Registro', formatDateTime(member.createdAt)],
    ['Última edición', formatDateTime(member.updatedAt)],
  ];

  return (
    <div className="space-y-8">
      <div className="pr-10">
        <SheetTitle className="text-3xl font-extrabold leading-none tracking-tight">
          {member.fullName}
        </SheetTitle>
        <SheetDescription className="mt-2 font-mono text-base">{member.memberCode}</SheetDescription>
        <StatusBadge status={member.status} className="mt-3" />
      </div>

      {code ? <AccessCodeReveal {...code} /> : null}

      {editing ? (
        <MemberForm
          member={member}
          pending={update.isPending}
          error={update.error}
          onCancel={() => {
            update.reset();
            setEditing(false);
          }}
          onSubmit={(values) => save(values, 'Socio actualizado', () => setEditing(false))}
        />
      ) : (
        <>
          {canEdit ? (
            <div>
              <h3 className="mb-3 font-semibold">Cambiar estado</h3>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(STATUS_LABEL) as MemberStatus[]).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={status === member.status ? 'secondary' : 'outline'}
                    aria-pressed={status === member.status}
                    disabled={update.isPending || status === member.status}
                    onClick={() => changeStatus(status)}
                    data-testid={`button-status-${status}`}
                  >
                    {STATUS_LABEL[status]}
                  </Button>
                ))}
              </div>
              {confirm ? null : (
                <div className="mt-4">
                  <FormError error={update.error} />
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tu rol es de consulta. Los datos personales se muestran ocultos.
            </p>
          )}
          <dl className="border-t border-border">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 border-b border-border py-3">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  update.reset();
                  setEditing(true);
                }}
                data-testid="button-edit-member"
              >
                <Pencil /> Editar datos
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  regenerate.reset();
                  setConfirm('code');
                }}
                data-testid="button-regenerate-code"
              >
                <KeyRound /> Generar código nuevo
              </Button>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirm === 'code'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="¿Generar un código nuevo?"
        description={`El código actual de ${member.fullName} dejará de funcionar. El nuevo se mostrará una sola vez.`}
        confirmLabel="Generar código"
        pending={regenerate.isPending}
        error={regenerate.error}
        onConfirm={() =>
          regenerate.mutate(
            { id },
            {
              onSuccess: (data) => {
                setCode(data);
                setConfirm(null);
              },
            },
          )
        }
      />
      <ConfirmDialog
        open={confirm === 'suspend'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="¿Suspender a este socio?"
        description={`${member.fullName} quedará con el acceso suspendido hasta que cambies su estado.`}
        confirmLabel="Suspender"
        pending={update.isPending}
        error={update.error}
        onConfirm={() => save({ status: 'suspendido' }, 'Socio suspendido', () => setConfirm(null))}
      />
    </div>
  );
}
