import { useSite } from '@/lib/site';
import { cn } from '@/lib/utils';

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { site } = useSite();
  const { name, logoUrl } = site.brand;
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      {logoUrl ? (
        <img src={logoUrl} alt={name} className="h-9 w-auto max-w-36 object-contain" />
      ) : (
        <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden="true">
          <rect width="32" height="32" rx="4" className="fill-primary" />
          <path
            d="M7 6h6v20H7zM19 6h6v20h-6zM13 13h6v6h-6zM3 11h4v10H3zM25 11h4v10h-4z"
            className="fill-primary-foreground"
          />
        </svg>
      )}
      {compact ? null : (
        <span className="truncate pt-0.5 font-display text-base font-bold leading-none tracking-tight sm:text-lg">
          {name}
        </span>
      )}
    </span>
  );
}
