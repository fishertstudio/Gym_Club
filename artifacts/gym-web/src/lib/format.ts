const copFormat = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});
const numberFormat = new Intl.NumberFormat('es-CO');
const dateFormat = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Bogota',
});
const dateTimeFormat = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

export const formatCop = (value: number) => copFormat.format(value);
export const formatNumber = (value: number) => numberFormat.format(value);
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

export const STATUS_LABEL = {
  activo: 'Activo',
  pendiente_pago: 'Pendiente de pago',
  suspendido: 'Suspendido',
} as const;

export const SOURCE_LABEL = {
  qr_scan: 'Escaneo de QR',
  direct_web: 'Web directa',
  admin_manual: 'Registro manual',
} as const;

export const ROLE_LABEL = {
  super_admin: 'Superadministrador',
  reception_admin: 'Recepción',
  readonly_analyst: 'Analista (solo lectura)',
} as const;

export const SEVERITY_LABEL = {
  info: 'Informativo',
  warning: 'Advertencia',
  critical: 'Crítico',
} as const;

export interface ReadableError {
  status?: number;
  code?: string;
  message: string;
}

export function readError(error: unknown): ReadableError {
  const fallback = 'No pudimos completar la solicitud. Revisa tu conexión e inténtalo de nuevo.';
  if (typeof error !== 'object' || error === null) return { message: fallback };
  const { status, data } = error as { status?: unknown; data?: unknown };
  const body =
    typeof data === 'object' && data !== null
      ? (data as { error?: unknown; code?: unknown })
      : {};
  return {
    status: typeof status === 'number' ? status : undefined,
    code: typeof body.code === 'string' ? body.code : undefined,
    message: typeof body.error === 'string' && body.error ? body.error : fallback,
  };
}

export function downloadCsv(filename: string, csv: string): void {
  // La marca BOM permite que Excel lea correctamente las tildes.
  const text = csv.startsWith('\ufeff') ? csv : `\ufeff${csv}`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
