import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getGetMemberAccountQueryKey,
  useGetMemberAccount,
  useLoginMember,
  useLogoutMember,
  type MemberAccount,
} from '@workspace/api-client-react';
import { FormError, LoadError, StatusBadge } from '@/components/feedback';
import { TextField } from '@/components/fields';
import { Logo } from '@/components/logo';
import { PublicLayout } from '@/components/public-layout';
import { useRegister } from '@/components/register-modal';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, readError } from '@/lib/format';
import { usePageTitle, useSite } from '@/lib/site';

const schema = z.object({
  memberCode: z
    .string()
    .trim()
    .min(4, 'El ID tiene al menos 4 caracteres.')
    .max(30, 'Máximo 30 caracteres.'),
  accessCode: z
    .string()
    .trim()
    .min(6, 'El código tiene al menos 6 caracteres.')
    .max(40, 'Máximo 40 caracteres.'),
});

function MemberLoginForm() {
  const queryClient = useQueryClient();
  const login = useLoginMember();
  const register = useRegister();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { memberCode: '', accessCode: '' },
  });
  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4.5rem)] max-w-[90rem] lg:grid-cols-2">
      <div className="flex flex-col justify-center px-4 py-14 sm:px-8 lg:px-16">
        <h1 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
          Entra a tu cuenta
        </h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">
          Usa el ID de socio y el código de acceso que recibiste al registrarte.
        </p>
        <Form {...form}>
          <form
            noValidate
            className="mt-9 max-w-md space-y-5"
            onSubmit={form.handleSubmit((data) =>
              login.mutate(
                { data },
                {
                  onSuccess: (account) =>
                    queryClient.setQueryData(getGetMemberAccountQueryKey(), account),
                },
              ),
            )}
            data-testid="form-member-login"
          >
            <TextField
              control={form.control}
              name="memberCode"
              label="ID de socio"
              autoComplete="username"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
            />
            <TextField
              control={form.control}
              name="accessCode"
              label="Código de acceso"
              type="password"
              autoComplete="current-password"
              maxLength={40}
              hint="Si lo perdiste, la recepción de tu sede puede generar uno nuevo."
            />
            <FormError error={login.error} />
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={login.isPending}
              data-testid="button-member-login"
            >
              {login.isPending ? 'Entrando' : 'Entrar'}
            </Button>
          </form>
        </Form>
        <p className="mt-6 text-muted-foreground">
          ¿Aún no eres socio?{' '}
          <button
            type="button"
            className="py-2 font-semibold text-foreground underline underline-offset-4"
            onClick={() => register()}
            data-testid="button-login-register"
          >
            Registrarme
          </button>
        </p>
      </div>
      <img
        src={`${import.meta.env.BASE_URL}images/cardio.jpg`}
        alt=""
        className="hidden size-full min-h-0 bg-card object-cover lg:block"
      />
    </div>
  );
}

const STATUS_TEXT = {
  activo: 'Tu plan está activo. Presenta tu ID de socio en la recepción.',
  pendiente_pago:
    'Tu registro está completo, pero el plan aún no está activo. Acércate a la recepción de tu sede para activarlo.',
  suspendido: 'Tu acceso está suspendido. Habla con la recepción de tu sede para revisar tu caso.',
} as const;

function Account({ account }: { account: MemberAccount }) {
  const queryClient = useQueryClient();
  const logout = useLogoutMember();
  const { site } = useSite();
  const branch = site.branches.find((b) => b.id === account.branchId);
  const rows = [
    ['Correo', account.emailMasked],
    ['Teléfono', account.phoneMasked],
    ['Documento', account.documentMasked ?? 'Sin registrar'],
    ['Objetivo', account.goal],
    ['Socio desde', formatDate(account.createdAt)],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
          Hola, {account.fullName.split(' ')[0]}
        </h1>
        <Button
          variant="outline"
          disabled={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, {
              onSuccess: () =>
                void queryClient.resetQueries({ queryKey: getGetMemberAccountQueryKey() }),
            })
          }
          data-testid="button-member-logout"
        >
          <LogOut /> {logout.isPending ? 'Cerrando' : 'Cerrar sesión'}
        </Button>
      </div>
      {logout.isError ? (
        <div className="mt-5">
          <FormError error={logout.error} />
        </div>
      ) : null}

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div>
          <div className="flex min-h-72 flex-col overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-start justify-between gap-4 p-6 sm:p-8">
              <Logo />
              <StatusBadge status={account.status} />
            </div>
            <div className="mt-auto p-6 sm:p-8">
              <p className="text-xl font-semibold" data-testid="text-account-name">
                {account.fullName}
              </p>
              <p
                className="mt-1 break-all font-mono text-3xl tracking-wide sm:text-4xl"
                data-testid="text-account-code"
              >
                {account.memberCode}
              </p>
            </div>
            <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 bg-primary px-6 py-4 font-semibold text-primary-foreground sm:px-8">
              <span data-testid="text-account-plan">{account.planName}</span>
              <span>{account.branchName}</span>
            </div>
          </div>
          <p className="mt-5 max-w-lg text-lg" data-testid="text-account-status">
            {STATUS_TEXT[account.status]}
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Tus datos</h2>
          <dl className="mt-4 border-t border-border">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 border-b border-border py-3.5">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">
            Ocultamos parte de tus datos por seguridad.
          </p>
          {branch ? (
            <div className="mt-9">
              <h2 className="font-display text-2xl font-bold tracking-tight">{branch.name}</h2>
              <p className="mt-2">
                {branch.address}, {branch.city}
              </p>
              <p className="text-muted-foreground">{branch.reference}</p>
              <p className="mt-3 tabular-nums">Entre semana: {branch.weekdayHours}</p>
              <p className="tabular-nums">Fin de semana: {branch.weekendHours}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function Cuenta() {
  usePageTitle('Mi cuenta');
  const account = useGetMemberAccount({
    query: { queryKey: getGetMemberAccountQueryKey(), retry: false },
  });
  const unauthorized = account.isError && readError(account.error).status === 401;
  return (
    <PublicLayout>
      {unauthorized ? (
        <MemberLoginForm />
      ) : account.data ? (
        <Account account={account.data} />
      ) : account.isError ? (
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
          <LoadError
            title="No pudimos abrir tu cuenta"
            error={account.error}
            onRetry={() => void account.refetch()}
          />
        </div>
      ) : (
        <div className="mx-auto max-w-6xl space-y-10 px-4 py-16 sm:px-8" aria-busy="true">
          <Skeleton className="h-16 w-80 max-w-full" />
          <div className="grid gap-10 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
