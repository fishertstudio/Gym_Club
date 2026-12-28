import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'wouter';
import { z } from 'zod';
import { getGetAdminMeQueryKey, useLoginAdmin } from '@workspace/api-client-react';
import { FormError } from '@/components/feedback';
import { TextField } from '@/components/fields';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { readError } from '@/lib/format';

const schema = z.object({
  email: z.string().trim().max(160).email('Escribe un correo válido.'),
  password: z.string().min(1, 'Escribe tu contraseña.').max(128, 'Máximo 128 caracteres.'),
  totp: z.string().trim(),
});

export function AdminLoginScreen() {
  const queryClient = useQueryClient();
  const login = useLoginAdmin();
  const [mfa, setMfa] = useState(false);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', totp: '' },
  });

  const submit = form.handleSubmit(({ email, password, totp }) => {
    if (mfa && !/^\d{6}$/.test(totp)) {
      form.setError('totp', { message: 'Escribe los 6 dígitos de tu aplicación.' });
      return;
    }
    login.mutate(
      { data: { email, password, ...(mfa ? { totp } : {}) } },
      {
        onSuccess: (admin) => queryClient.setQueryData(getGetAdminMeQueryKey(), admin),
        onError: (error) => {
          if (readError(error).code === 'mfa_required') setMfa(true);
          else if (mfa) form.setValue('totp', '');
        },
      },
    );
  });

  const asksCode = login.isError && readError(login.error).code === 'mfa_required';

  return (
    <main className="grid min-h-[100dvh] lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-5 py-7 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 py-3 text-sm text-muted-foreground hover:text-foreground"
            data-testid="link-public-site"
          >
            <ArrowLeft className="size-4" /> Ir al sitio
          </Link>
        </div>
        <div className="my-auto w-full max-w-md py-12">
          <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
            {mfa ? 'Confirma que eres tú' : 'Portal Admin'}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            {mfa
              ? 'Abre tu aplicación de autenticación y escribe el código de 6 dígitos.'
              : 'Acceso exclusivo para el equipo. Cada ingreso queda registrado.'}
          </p>
          <Form {...form}>
            <form noValidate onSubmit={submit} className="mt-9 space-y-5" data-testid="form-admin-login">
              {mfa ? (
                <TextField
                  key="totp"
                  control={form.control}
                  name="totp"
                  label="Código de verificación"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
                />
              ) : (
                <>
                  <TextField
                    control={form.control}
                    name="email"
                    label="Correo"
                    type="email"
                    autoComplete="username"
                    maxLength={160}
                  />
                  <TextField
                    control={form.control}
                    name="password"
                    label="Contraseña"
                    type="password"
                    autoComplete="current-password"
                    maxLength={128}
                  />
                </>
              )}
              {asksCode ? null : <FormError error={login.error} />}
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={login.isPending}
                data-testid="button-admin-login"
              >
                {login.isPending ? 'Verificando' : mfa ? 'Confirmar' : 'Entrar'}
              </Button>
              {mfa ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => {
                    setMfa(false);
                    login.reset();
                    form.reset();
                  }}
                  data-testid="button-other-account"
                >
                  Usar otra cuenta
                </Button>
              ) : null}
            </form>
          </Form>
        </div>
      </div>
      <img
        src={`${import.meta.env.BASE_URL}images/fuerza.jpg`}
        alt=""
        className="hidden h-[100dvh] w-full bg-card object-cover lg:block"
      />
    </main>
  );
}
