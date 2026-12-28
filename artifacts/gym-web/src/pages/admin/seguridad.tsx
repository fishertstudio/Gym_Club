import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getGetAdminMeQueryKey,
  useChangeAdminPassword,
  useDisableAdminMfa,
  useEnableAdminMfa,
  useSetupAdminMfa,
  type AdminUser,
} from '@workspace/api-client-react';
import { CopyButton, FormError } from '@/components/feedback';
import { TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { PageHeader, useAdmin } from './context';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Escribe tu contraseña actual.').max(128),
    newPassword: z.string().min(12, 'Mínimo 12 caracteres.').max(128, 'Máximo 128 caracteres.'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, {
    path: ['confirm'],
    message: 'Las contraseñas no coinciden.',
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: 'Usa una contraseña distinta de la actual.',
  });

function useStoreAdmin() {
  const queryClient = useQueryClient();
  return (admin: AdminUser) => queryClient.setQueryData(getGetAdminMeQueryKey(), admin);
}

export function PasswordForm() {
  const change = useChangeAdminPassword();
  const store = useStoreAdmin();
  const { toast } = useToast();
  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={form.handleSubmit(({ currentPassword, newPassword }) =>
          change.mutate(
            { data: { currentPassword, newPassword } },
            {
              onSuccess: (admin) => {
                form.reset();
                toast({ title: 'Contraseña actualizada' });
                store(admin);
              },
            },
          ),
        )}
        data-testid="form-password"
      >
        <TextField
          control={form.control}
          name="currentPassword"
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          maxLength={128}
        />
        <TextField
          control={form.control}
          name="newPassword"
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          hint="Mínimo 12 caracteres. Una frase larga es más fácil de recordar."
        />
        <TextField
          control={form.control}
          name="confirm"
          label="Repite la contraseña nueva"
          type="password"
          autoComplete="new-password"
          maxLength={128}
        />
        <FormError error={change.error} />
        <Button type="submit" disabled={change.isPending} data-testid="button-save-password">
          {change.isPending ? 'Guardando' : 'Cambiar contraseña'}
        </Button>
      </form>
    </Form>
  );
}

const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Escribe los 6 dígitos.'),
});

function CodeForm({
  label,
  pending,
  error,
  destructive,
  onSubmit,
  onCancel,
}: {
  label: string;
  pending: boolean;
  error: unknown;
  destructive?: boolean;
  onSubmit: (code: string) => void;
  onCancel: () => void;
}) {
  const form = useForm<z.infer<typeof codeSchema>>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        className="max-w-sm space-y-4"
        onSubmit={form.handleSubmit(({ code }) => onSubmit(code))}
        data-testid="form-mfa-code"
      >
        <TextField
          control={form.control}
          name="code"
          label="Código de 6 dígitos"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
        />
        <FormError error={error} />
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            variant={destructive ? 'destructive' : 'default'}
            disabled={pending}
            data-testid="button-submit-mfa"
          >
            {pending ? 'Verificando' : label}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={pending}
            data-testid="button-cancel-mfa"
          >
            Cancelar
          </Button>
        </div>
      </form>
    </Form>
  );
}

function MfaPanel() {
  const admin = useAdmin();
  const store = useStoreAdmin();
  const { toast } = useToast();
  const setup = useSetupAdminMfa();
  const enable = useEnableAdminMfa();
  const disable = useDisableAdminMfa();
  const [disabling, setDisabling] = useState(false);

  if (admin.mfaEnabled) {
    return (
      <div className="space-y-6">
        <p className="flex gap-3" data-testid="status-mfa">
          <ShieldCheck className="size-6 shrink-0 text-ok" />
          <span>
            <strong className="block">Doble factor activo</strong>
            <span className="text-muted-foreground">
              Pedimos un código de tu aplicación en cada ingreso.
            </span>
          </span>
        </p>
        {disabling ? (
          <CodeForm
            label="Desactivar doble factor"
            destructive
            pending={disable.isPending}
            error={disable.error}
            onCancel={() => {
              disable.reset();
              setDisabling(false);
            }}
            onSubmit={(code) =>
              disable.mutate(
                { data: { code } },
                {
                  onSuccess: (user) => {
                    store(user);
                    setup.reset();
                    setDisabling(false);
                    toast({ title: 'Doble factor desactivado' });
                  },
                },
              )
            }
          />
        ) : (
          <Button
            variant="outline"
            onClick={() => setDisabling(true)}
            data-testid="button-disable-mfa"
          >
            Desactivar
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="flex gap-3" data-testid="status-mfa">
        <ShieldOff className="size-6 shrink-0 text-warn" />
        <span>
          <strong className="block">Doble factor inactivo</strong>
          <span className="text-muted-foreground">
            Protege tu cuenta con una aplicación de autenticación.
          </span>
        </span>
      </p>
      {setup.data ? (
        <div className="space-y-6">
          <p>Escanea el código con tu aplicación y escribe los 6 dígitos que aparecen.</p>
          <div className="flex flex-wrap items-start gap-6">
            <div className="w-48 rounded-md bg-[#f7f8f9] p-1">
              <QRCodeSVG
                value={setup.data.otpauthUrl}
                level="M"
                marginSize={3}
                bgColor="#f7f8f9"
                fgColor="#141618"
                title="Código QR para la aplicación de autenticación"
                className="size-full"
                data-testid="img-mfa-qr"
              />
            </div>
            <div className="min-w-0 max-w-full flex-1 basis-52">
              <p className="text-sm text-muted-foreground">¿No puedes escanearlo? Usa esta clave:</p>
              <p className="my-3 select-all break-all font-mono text-lg" data-testid="text-mfa-secret">
                {setup.data.secret}
              </p>
              <CopyButton value={setup.data.secret} label="Copiar clave" />
            </div>
          </div>
          <CodeForm
            label="Activar doble factor"
            pending={enable.isPending}
            error={enable.error}
            onCancel={() => {
              setup.reset();
              enable.reset();
            }}
            onSubmit={(code) =>
              enable.mutate(
                { data: { code } },
                {
                  onSuccess: (user) => {
                    setup.reset();
                    store(user);
                    toast({ title: 'Doble factor activado' });
                  },
                },
              )
            }
          />
        </div>
      ) : (
        <>
          <FormError error={setup.error} />
          <Button
            onClick={() => setup.mutate()}
            disabled={setup.isPending}
            data-testid="button-setup-mfa"
          >
            {setup.isPending ? 'Preparando' : 'Configurar doble factor'}
          </Button>
        </>
      )}
    </div>
  );
}

export default function Seguridad() {
  const admin = useAdmin();
  return (
    <>
      <PageHeader title="Mi seguridad" description={admin.email} />
      <div className="grid gap-12 border-t border-border pt-8 xl:grid-cols-2 xl:gap-20">
        <section>
          <h2 className="mb-6 font-display text-2xl font-bold tracking-tight">Contraseña</h2>
          <div className="max-w-md">
            <PasswordForm />
          </div>
        </section>
        <section>
          <h2 className="mb-6 font-display text-2xl font-bold tracking-tight">Doble factor</h2>
          <MfaPanel />
        </section>
      </div>
    </>
  );
}
