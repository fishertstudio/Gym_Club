import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useLocation } from 'wouter';
import {
  useCreateRegistrationQr,
  useListPlans,
  type QrToken,
} from '@workspace/api-client-react';
import { BranchOptions, NativeSelect } from '@/components/fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCop, readError } from '@/lib/format';
import { useSite } from '@/lib/site';
import { cn } from '@/lib/utils';

const RegisterContext = createContext<((planId?: string, branchId?: string) => void) | null>(null);

export function useRegister() {
  const open = useContext(RegisterContext);
  if (!open) throw new Error('useRegister debe usarse dentro de RegisterProvider');
  return open;
}

export function RegisterProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState('');
  const { setBranchId } = useSite();

  const openModal = useCallback(
    (plan?: string, branch?: string) => {
      if (plan) setPlanId(plan);
      if (branch) setBranchId(branch);
      setOpen(true);
    },
    [setBranchId],
  );

  return (
    <RegisterContext.Provider value={openModal}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-4xl gap-0 p-0 max-md:h-[100dvh] max-md:max-h-none max-md:content-start md:grid-cols-[1.15fr_1fr]"
          data-testid="modal-register"
        >
          <RegisterBody planId={planId} onPlan={setPlanId} onClose={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </RegisterContext.Provider>
  );
}

function registrationUrl(token: QrToken): string {
  const params = new URLSearchParams({
    plan: token.planId,
    sede: token.branchId,
    nonce: token.nonce,
    exp: String(token.exp),
    sig: token.sig,
  });
  return `${window.location.origin}${import.meta.env.BASE_URL}registro?${params}`;
}

function RegisterBody({
  planId,
  onPlan,
  onClose,
}: {
  planId: string;
  onPlan: (id: string) => void;
  onClose: () => void;
}) {
  const { site, branchId, setBranchId } = useSite();
  const [, navigate] = useLocation();
  const plans = useListPlans();
  const plan =
    plans.data?.find((p) => p.id === planId) ??
    plans.data?.find((p) => p.highlighted) ??
    plans.data?.[0];
  const selectedPlan = plan?.id ?? '';

  const qr = useCreateRegistrationQr();
  const mutateRef = useRef(qr.mutate);
  mutateRef.current = qr.mutate;
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const generate = useCallback(() => {
    if (!selectedPlan) return;
    mutateRef.current(
      { data: { planId: selectedPlan, branchId } },
      {
        onSuccess: (token) => {
          setNow(Date.now());
          setDeadline(Date.now() + token.ttlSeconds * 1000);
        },
      },
    );
  }, [selectedPlan, branchId]);

  useEffect(generate, [generate]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const token = qr.data;
  const url = useMemo(() => (token ? registrationUrl(token) : ''), [token]);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const ready = !!token && !qr.isPending && deadline > 0;
  const expired = ready && remaining === 0;
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const ratio = token ? Math.min(1, (deadline - now) / (token.ttlSeconds * 1000)) : 0;

  const openHere = () => {
    onClose();
    navigate(`/registro?${new URLSearchParams({ plan: selectedPlan, sede: branchId })}`);
  };

  return (
    <>
      <div className="flex flex-col p-6 pt-8 sm:p-9">
        <DialogTitle className="pr-8 text-4xl font-extrabold leading-[0.95] sm:text-5xl">
          Empieza tu registro
        </DialogTitle>
        <DialogDescription className="mt-3 max-w-sm text-base">
          Elige plan y sede. Escanea el código con tu celular o completa el formulario en este
          dispositivo.
        </DialogDescription>

        <div className="mt-7 space-y-5">
          <div>
            <label htmlFor="modal-plan" className="mb-2 block text-sm font-semibold">
              Plan
            </label>
            {plans.isLoading ? (
              <Skeleton className="h-11 w-full" />
            ) : plans.isError ? (
              <Button
                variant="outline"
                onClick={() => void plans.refetch()}
                data-testid="button-retry-plans"
              >
                Volver a cargar los planes
              </Button>
            ) : (
              <NativeSelect
                id="modal-plan"
                value={selectedPlan}
                onChange={(e) => onPlan(e.target.value)}
                data-testid="select-modal-plan"
              >
                {plans.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </div>
          <div>
            <label htmlFor="modal-branch" className="mb-2 block text-sm font-semibold">
              Sede
            </label>
            <NativeSelect
              id="modal-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              data-testid="select-modal-branch"
            >
              <BranchOptions branches={site.branches} />
            </NativeSelect>
          </div>
        </div>

        {plan ? (
          <p className="mt-7 border-t border-border pt-5" data-testid="text-modal-price">
            <span className="font-display text-3xl font-bold tabular-nums">
              {formatCop(plan.priceCop)}
            </span>
            <span className="ml-2 text-muted-foreground">COP, {plan.billingPeriod}</span>
          </p>
        ) : null}

        <Button
          size="lg"
          className="mt-7 w-full md:mt-auto"
          onClick={openHere}
          data-testid="button-open-form-here"
        >
          Abrir formulario aquí mismo
          <ArrowRight />
        </Button>
      </div>

      <div className="flex flex-col items-center justify-center border-t border-border bg-background p-6 sm:p-9 md:border-l md:border-t-0">
        <div className="relative w-full max-w-64">
          <div className="grid aspect-square place-items-center overflow-hidden rounded-md bg-[#f7f8f9] p-1">
            {qr.isError ? (
              <p className="p-6 text-center text-sm text-[#1b1d20]" role="alert">
                {readError(qr.error).message}
              </p>
            ) : ready ? (
              <QRCodeSVG
                value={url}
                level="M"
                marginSize={3}
                bgColor="#f7f8f9"
                fgColor="#141618"
                title="Código QR de registro"
                className={cn('size-full transition-opacity', expired && 'opacity-10')}
                data-testid="img-registration-qr"
              />
            ) : (
              <div
                className="size-3/4 animate-pulse rounded-sm bg-[#d9dcdf]"
                aria-label="Generando código"
              />
            )}
          </div>
          {expired ? (
            <p className="absolute inset-0 grid place-items-center p-8 text-center font-display text-2xl font-bold leading-tight text-[#141618]">
              Este código venció
            </p>
          ) : null}
        </div>

        <div className="mt-5 w-full max-w-64">
          <div className="h-1 overflow-hidden bg-muted" aria-hidden="true">
            <div
              className="h-full origin-left bg-primary transition-transform duration-500 ease-linear"
              style={{ transform: `scaleX(${ready ? Math.max(0, ratio) : 0})` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground" data-testid="text-qr-countdown">
              {expired ? (
                'Vencido'
              ) : ready ? (
                <>
                  Vence en <span className="font-mono text-foreground">{clock}</span>
                </>
              ) : qr.isError ? (
                'Sin código'
              ) : (
                'Generando'
              )}
            </p>
            <Button
              variant={expired || qr.isError ? 'default' : 'outline'}
              size="sm"
              onClick={generate}
              disabled={qr.isPending || !selectedPlan}
              data-testid="button-regenerate-qr"
            >
              <RefreshCw />
              Regenerar
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
