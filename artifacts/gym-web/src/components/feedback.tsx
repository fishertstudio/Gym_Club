import { useState, type ReactNode } from 'react';
import { AlertTriangle, Check, Copy, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MemberStatus } from '@workspace/api-client-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { STATUS_LABEL, formatNumber, readError } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_STYLE: Record<MemberStatus, string> = {
  activo: 'text-ok before:bg-ok',
  pendiente_pago: 'text-warn before:bg-warn',
  suspendido: 'text-destructive before:bg-destructive',
};

export function StatusBadge({ status, className }: { status: MemberStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold before:size-2 before:rounded-[1px]',
        STATUS_STYLE[status],
        className,
      )}
      data-testid={`status-${status}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function FormError({ error, children }: { error: unknown; children?: ReactNode }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm"
      data-testid="status-form-error"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="space-y-2">
        <p>{typeof error === 'string' ? error : readError(error).message}</p>
        {children}
      </div>
    </div>
  );
}

export function LoadError({
  error,
  onRetry,
  title = 'No pudimos cargar esta información',
}: {
  error: unknown;
  onRetry: () => void;
  title?: string;
}) {
  return (
    <div role="alert" className="rounded-md border border-border bg-card p-6 sm:p-8">
      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">{readError(error).message}</p>
      <Button variant="outline" className="mt-5" onClick={onRetry} data-testid="button-retry">
        Reintentar
      </Button>
    </div>
  );
}

export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-input px-6 py-14">
      <div className="mb-6 flex h-10 items-center" aria-hidden="true">
        <span className="knurl h-2 w-24" />
        <span className="h-7 w-2 bg-input" />
        <span className="h-2 w-16 bg-input" />
      </div>
      <h3 className="font-display text-2xl font-bold tracking-tight">{title}</h3>
      <div className="mt-2 max-w-md text-muted-foreground">{children}</div>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  noun,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  noun: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="flex items-center justify-between gap-4 pt-5" aria-label="Paginación">
      <p className="text-sm text-muted-foreground" data-testid="text-pagination">
        {formatNumber(total)} {noun}. Página {formatNumber(page)} de {formatNumber(pages)}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="icon"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Página anterior"
          data-testid="button-page-prev"
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Página siguiente"
          data-testid="button-page-next"
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  pending,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  pending: boolean;
  error?: unknown;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl font-bold tracking-tight">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={error} />
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={pending} data-testid="button-cancel-confirm">
            Cancelar
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={pending}
            data-testid="button-confirm"
          >
            {pending ? 'Procesando' : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function CopyButton({ value, label = 'Copiar' }: { value: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('ok');
    } catch {
      setState('fail');
    }
    setTimeout(() => setState('idle'), 2200);
  };
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void copy()}
      aria-live="polite"
      data-testid="button-copy"
    >
      {state === 'ok' ? <Check /> : <Copy />}
      {state === 'ok' ? 'Copiado' : state === 'fail' ? 'Cópialo a mano' : label}
    </Button>
  );
}

export function AccessCodeReveal({
  memberCode,
  accessCode,
}: {
  memberCode: string;
  accessCode: string;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="bg-primary p-5 text-primary-foreground sm:p-7">
        <p className="text-sm font-semibold">Código de acceso</p>
        <p
          className="mt-2 select-all break-all font-mono text-3xl font-medium tracking-wide sm:text-4xl"
          data-testid="text-access-code"
        >
          {accessCode}
        </p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 bg-background p-5 sm:px-7">
        <div>
          <p className="text-sm text-muted-foreground">ID de socio</p>
          <p className="mt-1 select-all font-mono text-xl" data-testid="text-member-code">
            {memberCode}
          </p>
        </div>
        <CopyButton
          value={`ID de socio: ${memberCode}\nCódigo de acceso: ${accessCode}`}
          label="Copiar ambos"
        />
      </div>
      <p className="flex gap-3 border-t border-border bg-background p-5 text-sm sm:px-7">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
        <span>
          <strong>Guárdalo ahora.</strong> Este código se muestra una sola vez y no podremos volver a
          enseñarlo.
        </span>
      </p>
    </div>
  );
}
