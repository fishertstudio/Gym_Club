import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getListAdminUsersQueryKey,
  useCreateAdminUser,
  useListAdminUsers,
  useRevokeAdminSessions,
  useUpdateAdminUser,
  type AdminUser,
  type AdminUserRole,
  type AdminUserUpdate,
} from '@workspace/api-client-react';
import {
  ConfirmDialog,
  EmptyState,
  FormError,
  LoadError,
  RowsSkeleton,
} from '@/components/feedback';
import { NativeSelect, SelectField, TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { ROLE_LABEL, formatDateTime, readError } from '@/lib/format';
import { PageHeader, useAdmin } from './context';

const schema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(80, 'Máximo 80 caracteres.'),
  email: z.string().trim().max(160, 'Máximo 160 caracteres.').email('Escribe un correo válido.'),
  role: z.enum(['super_admin', 'reception_admin', 'readonly_analyst']),
  password: z.string().min(12, 'Mínimo 12 caracteres.').max(128, 'Máximo 128 caracteres.'),
});

const roleOptions = Object.entries(ROLE_LABEL).map(([value, label]) => (
  <option key={value} value={value}>
    {label}
  </option>
));

function CreateUserForm({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const create = useCreateAdminUser();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', role: 'reception_admin', password: '' },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={form.handleSubmit((data) =>
          create.mutate(
            { data },
            {
              onSuccess: (user) => {
                void queryClient.invalidateQueries({ queryKey: getListAdminUsersQueryKey() });
                toast({ title: `${user.name} ya hace parte del equipo` });
                onClose();
              },
            },
          ),
        )}
        data-testid="form-admin-user"
      >
        <TextField control={form.control} name="name" label="Nombre" autoComplete="off" maxLength={80} />
        <TextField
          control={form.control}
          name="email"
          label="Correo"
          type="email"
          autoComplete="off"
          maxLength={160}
        />
        <SelectField control={form.control} name="role" label="Rol">
          {roleOptions}
        </SelectField>
        <TextField
          control={form.control}
          name="password"
          label="Contraseña inicial"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          hint="Mínimo 12 caracteres."
        />
        <FormError error={create.error} />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={create.isPending}
            data-testid="button-cancel-user"
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={create.isPending} data-testid="button-save-user">
            {create.isPending ? 'Creando' : 'Crear acceso'}
          </Button>
        </div>
      </form>
    </Form>
  );
}

type Pending =
  | { kind: 'revoke'; user: AdminUser }
  | { kind: 'deactivate'; user: AdminUser }
  | { kind: 'role'; user: AdminUser; role: AdminUserRole };

export default function Equipo() {
  const me = useAdmin();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const users = useListAdminUsers({ query: { queryKey: getListAdminUsersQueryKey() } });
  const update = useUpdateAdminUser();
  const revoke = useRevokeAdminSessions();
  const [creating, setCreating] = useState(false);
  const [action, setAction] = useState<Pending | null>(null);

  const ask = (next: Pending) => {
    update.reset();
    revoke.reset();
    setAction(next);
  };

  const apply = (user: AdminUser, data: AdminUserUpdate, message: string) =>
    update.mutate(
      { id: user.id, data },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListAdminUsersQueryKey() });
          toast({ title: message });
          setAction(null);
        },
        onError: (error) => {
          if (data.active === true)
            toast({
              variant: 'destructive',
              title: 'No se pudo activar',
              description: readError(error).message,
            });
        },
      },
    );

  const confirm = () => {
    if (!action) return;
    const { user } = action;
    if (action.kind === 'role') {
      apply(user, { role: action.role }, `Rol de ${user.name} actualizado`);
    } else if (action.kind === 'deactivate') {
      apply(user, { active: false }, `${user.name} ya no tiene acceso`);
    } else {
      revoke.mutate(
        { id: user.id },
        {
          onSuccess: () => {
            toast({ title: `Sesiones de ${user.name} cerradas` });
            setAction(null);
          },
        },
      );
    }
  };

  const copy =
    action?.kind === 'role'
      ? {
          title: '¿Cambiar el rol?',
          description: `${action.user.name} pasará a tener el rol ${ROLE_LABEL[action.role]}.`,
          label: 'Cambiar rol',
        }
      : action?.kind === 'deactivate'
        ? {
            title: '¿Desactivar este acceso?',
            description: `${action.user.name} no podrá entrar al portal hasta que lo actives de nuevo.`,
            label: 'Desactivar',
          }
        : {
            title: '¿Cerrar todas sus sesiones?',
            description: `${action?.user.name ?? ''} tendrá que iniciar sesión de nuevo en todos sus dispositivos.`,
            label: 'Cerrar sesiones',
          };

  return (
    <>
      <PageHeader title="Equipo" description="Personas con acceso al portal y lo que puede hacer cada una.">
        <Button onClick={() => setCreating(true)} data-testid="button-create-user">
          <Plus /> Nuevo acceso
        </Button>
      </PageHeader>

      {users.isError ? (
        <LoadError error={users.error} onRetry={() => void users.refetch()} />
      ) : !users.data ? (
        <RowsSkeleton rows={4} />
      ) : users.data.length === 0 ? (
        <EmptyState title="Sin accesos">
          <p>Crea el primer acceso del equipo.</p>
        </EmptyState>
      ) : (
        <ul className="border-t border-border">
          {users.data.map((user) => {
            const self = user.id === me.id;
            return (
              <li
                key={user.id}
                className="grid items-center gap-x-6 gap-y-4 border-b border-border py-5 md:grid-cols-[1.5fr_1fr] xl:grid-cols-[1.5fr_14rem_8rem_auto]"
                data-testid={`row-user-${user.id}`}
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {user.name}
                    {self ? <span className="ml-2 font-normal text-muted-foreground">Tú</span> : null}
                  </p>
                  <p className="truncate text-muted-foreground">{user.email}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <span className={user.mfaEnabled ? 'text-ok' : 'text-warn'}>
                      {user.mfaEnabled ? 'Con doble factor' : 'Sin doble factor'}
                    </span>
                    {user.mustChangePassword ? ', debe cambiar la contraseña' : ''}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {user.lastLoginAt
                      ? `Último ingreso: ${formatDateTime(user.lastLoginAt)}`
                      : 'Nunca ha ingresado'}
                  </p>
                </div>
                <NativeSelect
                  aria-label={`Rol de ${user.name}`}
                  value={user.role}
                  disabled={self || update.isPending}
                  onChange={(e) =>
                    ask({ kind: 'role', user, role: e.target.value as AdminUserRole })
                  }
                  data-testid={`select-role-${user.id}`}
                >
                  {roleOptions}
                </NativeSelect>
                <label className="flex min-h-11 items-center gap-3">
                  <Switch
                    checked={user.active}
                    disabled={self || update.isPending}
                    onCheckedChange={(active) =>
                      active
                        ? apply(user, { active }, `${user.name} tiene acceso de nuevo`)
                        : ask({ kind: 'deactivate', user })
                    }
                    aria-label={`Acceso de ${user.name}`}
                    data-testid={`switch-active-${user.id}`}
                  />
                  <span className="text-sm font-medium">{user.active ? 'Activo' : 'Inactivo'}</span>
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  onClick={() => ask({ kind: 'revoke', user })}
                  data-testid={`button-revoke-${user.id}`}
                >
                  Cerrar sesiones
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent data-testid="dialog-create-user">
          <DialogTitle>Nuevo acceso</DialogTitle>
          <DialogDescription className="mb-2 text-base">
            Comparte la contraseña inicial por un canal seguro.
          </DialogDescription>
          <CreateUserForm onClose={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!action}
        onOpenChange={(open) => !open && setAction(null)}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.label}
        pending={update.isPending || revoke.isPending}
        error={update.error ?? revoke.error}
        onConfirm={confirm}
      />
    </>
  );
}
