import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Clock, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useSearch } from 'wouter';
import { z } from 'zod';
import {
  getGetMemberAccountQueryKey,
  useListPlans,
  useRegisterMember,
  useVerifyRegistrationQr,
  type QrPayload,
  type RegistrationResult,
} from '@workspace/api-client-react';
import { AccessCodeReveal, FormError, LoadError } from '@/components/feedback';
import { BranchOptions, SelectField, TextField } from '@/components/fields';
import { PublicLayout } from '@/components/public-layout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { formatCop } from '@/lib/format';
import { usePageTitle, useSite } from '@/lib/site';

const schema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'Escribe tu nombre completo (mínimo 3 caracteres).')
    .max(100, 'Máximo 100 caracteres.'),
  email: z
    .string()
    .trim()
    .min(1, 'Escribe tu correo.')
    .max(160, 'Máximo 160 caracteres.')
    .email('Revisa el correo, por ejemplo nombre@empresa.com.'),
  phone: z
    .string()
    .trim()
    .min(7, 'El teléfono debe tener al menos 7 dígitos.')
    .max(20, 'Máximo 20 caracteres.')
    .regex(/^\+?[\d\s()-]+$/, 'Usa solo números, espacios y el signo +.')
    .refine((v) => v.replace(/\D/g, '').length >= 7, 'El teléfono debe tener al menos 7 dígitos.'),
  documentId: z.string().trim().max(30, 'Máximo 30 caracteres.'),
  branchId: z.string().min(1, 'Elige una sede.').max(40),
  planId: z.string().min(1, 'Elige un plan.').max(40),
  goal: z.string().min(1, 'Elige tu objetivo principal.').max(80),
  acceptTerms: z
    .boolean()
    .refine((v) => v, 'Debes aceptar los términos y la política de datos para registrarte.'),
});
type Values = z.infer<typeof schema>;

function QrState({
  pending,
  valid,
  reason,
  failed,
  onRetry,
}: {
  pending: boolean;
  valid: boolean;
  reason: string | null;
  failed: boolean;
  onRetry: () => void;
}) {
  if (pending) {
    return (
      <div className="animate-pulse rounded-md border border-border bg-card p-5" role="status" data-testid="status-qr">
        Verificando tu código QR
      </div>
    );
  }
  if (valid) {
    return (
      <div className="flex gap-4 rounded-md border border-ok/50 bg-ok/10 p-5" role="status" data-testid="status-qr">
        <ShieldCheck className="size-6 shrink-0 text-ok" />
        <div>
          <p className="font-semibold">Código QR válido</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ya elegimos el plan y la sede de tu código. Completa el formulario antes de que venza.
          </p>
        </div>
      </div>
    );
  }
  const why = (reason ?? '').toLowerCase();
  const expired = /expir|venc|caduc/.test(why);
  const used = /used|usad|utiliz|consum|replay/.test(why);
  const title = failed
    ? 'No pudimos verificar el código QR'
    : expired
      ? 'Este código QR venció'
      : used
        ? 'Este código QR ya se usó'
        : 'Este código QR no es válido';
  const detail = failed
    ? 'La verificación no respondió.'
    : expired
      ? 'Los códigos duran pocos minutos por seguridad.'
      : used
        ? 'Cada código sirve para un solo registro.'
        : 'Puede estar incompleto o haber sido modificado.';
  const Icon = expired ? Clock : TriangleAlert;
  return (
    <div className="flex gap-4 rounded-md border border-warn/50 bg-warn/10 p-5" role="status" data-testid="status-qr">
      <Icon className="size-6 shrink-0 text-warn" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {detail} Puedes continuar sin él: llena el formulario y tu registro quedará igual.
        </p>
        {failed ? (
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={onRetry}
            data-testid="button-retry-qr"
          >
            Verificar otra vez
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Success({ result }: { result: RegistrationResult }) {
  const [, navigate] = useLocation();
  const first = result.member.fullName.split(' ')[0];
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-8 sm:py-20" data-testid="status-registration-success">
      <h1 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
        Listo, {first}. Ya eres socio
      </h1>
      <p className="mb-8 mt-5 text-lg text-muted-foreground">
        {result.member.planName} en {result.member.branchName}. Con estos dos datos entras a tu
        cuenta.
      </p>
      <AccessCodeReveal memberCode={result.member.memberCode} accessCode={result.accessCode} />
      <Button
        size="lg"
        className="mt-7 w-full sm:w-auto"
        onClick={() => navigate('/cuenta')}
        data-testid="button-continue-account"
      >
        Ya lo guardé, ir a mi cuenta <ArrowRight />
      </Button>
    </div>
  );
}

export default function Registro() {
  usePageTitle('Registro');
  const { site, branchId } = useSite();
  const search = useSearch();
  const queryClient = useQueryClient();
  const plans = useListPlans();
  const register = useRegisterMember();
  const verify = useVerifyRegistrationQr();
  const verifyRef = useRef(verify.mutate);
  verifyRef.current = verify.mutate;
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [dropQr, setDropQr] = useState(false);

  const { plan, sede, payload, attempted } = useMemo(() => {
    const p = new URLSearchParams(search);
    const plan = p.get('plan') ?? '';
    const sede = p.get('sede') ?? '';
    const nonce = p.get('nonce');
    const sig = p.get('sig');
    const exp = p.get('exp');
    const complete = !!nonce && !!sig && !!exp && Number.isFinite(Number(exp));
    return {
      plan,
      sede,
      attempted: !!(nonce || sig || exp),
      payload: complete
        ? ({ planId: plan, branchId: sede, nonce, sig, exp: Number(exp) } as QrPayload)
        : null,
    };
  }, [search]);

  useEffect(() => {
    if (payload) verifyRef.current({ data: payload });
  }, [payload]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      documentId: '',
      branchId: site.branches.some((b) => b.id === sede) ? sede : branchId,
      planId: plan,
      goal: '',
      acceptTerms: false,
    },
  });

  // Si el plan del enlace no existe, el selector vuelve a pedirlo.
  const { getValues, setValue } = form;
  const planList = plans.data;
  useEffect(() => {
    if (!planList) return;
    if (!planList.some((p) => p.id === getValues('planId'))) setValue('planId', '');
  }, [planList, getValues, setValue]);

  const qrValid = verify.data?.valid === true && !dropQr;
  const selected = planList?.find((p) => p.id === form.watch('planId'));

  const send = (values: Values, withQr: boolean) => {
    register.mutate(
      { data: { ...values, ...(withQr && payload ? { qr: payload } : {}) } },
      {
        onSuccess: (data) => {
          setResult(data);
          queryClient.removeQueries({ queryKey: getGetMemberAccountQueryKey() });
          window.scrollTo({ top: 0, behavior: 'instant' });
        },
      },
    );
  };

  if (result) {
    return (
      <PublicLayout>
        <Success result={result} />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto grid max-w-[90rem] lg:grid-cols-[1fr_1.35fr]">
        <aside className="relative hidden overflow-hidden bg-card lg:block">
          <img
            src={`${import.meta.env.BASE_URL}images/vestier.jpg`}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-80"
          />
          <div
            className="absolute inset-0 bg-linear-to-t from-background via-background/40 to-transparent"
            aria-hidden="true"
          />
          {selected ? (
            <div className="sticky top-[calc(100dvh-16rem)] p-10" data-testid="text-selected-plan">
              <p className="font-display text-4xl font-bold leading-none tracking-tight">
                {selected.name}
              </p>
              <p className="mt-3 text-2xl font-semibold tabular-nums">
                {formatCop(selected.priceCop)}{' '}
                <span className="text-base font-normal text-foreground/80">
                  COP, {selected.billingPeriod}
                </span>
              </p>
              <p className="mt-2 max-w-sm text-foreground/85">{selected.description}</p>
            </div>
          ) : null}
        </aside>

        <div className="px-4 py-12 sm:px-8 sm:py-16 lg:px-16">
          <h1 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
            Tu registro
          </h1>
          <p className="mt-4 max-w-lg text-lg text-muted-foreground">
            Al terminar recibes tu ID de socio y un código de acceso.
          </p>

          {attempted && !dropQr ? (
            <div className="mt-8">
              <QrState
                pending={!!payload && (verify.isPending || verify.isIdle)}
                valid={qrValid}
                reason={verify.data?.reason ?? null}
                failed={verify.isError}
                onRetry={() => payload && verify.mutate({ data: payload })}
              />
            </div>
          ) : null}

          {plans.isError ? (
            <div className="mt-8">
              <LoadError
                title="No pudimos cargar los planes"
                error={plans.error}
                onRetry={() => void plans.refetch()}
              />
            </div>
          ) : null}

          <Form {...form}>
            <form
              noValidate
              onSubmit={form.handleSubmit((v) => send(v, qrValid))}
              className="mt-10 space-y-10"
              data-testid="form-registration"
            >
              <fieldset className="grid gap-5 sm:grid-cols-2">
                <legend className="mb-5 font-display text-2xl font-bold tracking-tight">
                  Tus datos
                </legend>
                <TextField
                  control={form.control}
                  name="fullName"
                  label="Nombre completo"
                  autoComplete="name"
                  maxLength={100}
                  className="sm:col-span-2"
                />
                <TextField
                  control={form.control}
                  name="email"
                  label="Correo electrónico"
                  type="email"
                  autoComplete="email"
                  maxLength={160}
                />
                <TextField
                  control={form.control}
                  name="phone"
                  label="Teléfono"
                  type="tel"
                  autoComplete="tel"
                  maxLength={20}
                />
                <TextField
                  control={form.control}
                  name="documentId"
                  label="Documento de identidad"
                  optional
                  maxLength={30}
                  className="sm:col-span-2"
                />
              </fieldset>
              <fieldset className="grid gap-5 sm:grid-cols-2">
                <legend className="mb-5 font-display text-2xl font-bold tracking-tight">
                  Tu entrenamiento
                </legend>
                <SelectField
                  control={form.control}
                  name="planId"
                  label="Plan"
                  placeholder={plans.isLoading ? 'Cargando planes' : 'Elige un plan'}
                >
                  {planList?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}, {formatCop(p.priceCop)}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  control={form.control}
                  name="branchId"
                  label="Sede preferida"
                  placeholder="Elige una sede"
                >
                  <BranchOptions branches={site.branches} />
                </SelectField>
                <SelectField
                  control={form.control}
                  name="goal"
                  label="Objetivo principal"
                  placeholder="Elige tu objetivo"
                  className="sm:col-span-2"
                >
                  {site.goals.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </SelectField>
              </fieldset>

              <FormField
                control={form.control}
                name="acceptTerms"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex gap-3">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(v === true)}
                          className="mt-0.5 size-5 border-input"
                          data-testid="checkbox-terms"
                        />
                      </FormControl>
                      <FormLabel className="text-base font-normal leading-relaxed">
                        Acepto los{' '}
                        <Link href="/terminos" target="_blank" className="font-semibold underline underline-offset-4">
                          términos y condiciones
                        </Link>{' '}
                        y autorizo el tratamiento de mis datos según la{' '}
                        <Link href="/privacidad" target="_blank" className="font-semibold underline underline-offset-4">
                          política de privacidad
                        </Link>
                        .
                      </FormLabel>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormError error={register.error}>
                {qrValid ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDropQr(true);
                      void form.handleSubmit((v) => send(v, false))();
                    }}
                    data-testid="button-submit-without-qr"
                  >
                    Enviar sin el código QR
                  </Button>
                ) : null}
              </FormError>

              <Button
                type="submit"
                size="lg"
                className="w-full sm:w-auto"
                disabled={register.isPending || (!!payload && verify.isPending)}
                data-testid="button-submit-registration"
              >
                {register.isPending ? 'Enviando registro' : 'Completar registro'}
              </Button>
            </form>
          </Form>
        </div>
      </div>
    </PublicLayout>
  );
}
