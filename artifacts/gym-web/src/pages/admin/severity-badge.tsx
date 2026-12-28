import { Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import type { AuditEntrySeverity } from '@workspace/api-client-react';
import { SEVERITY_LABEL } from '@/lib/format';
import { cn } from '@/lib/utils';

const STYLE = {
  info: { icon: Info, className: 'text-muted-foreground' },
  warning: { icon: TriangleAlert, className: 'text-warn' },
  critical: { icon: OctagonAlert, className: 'text-destructive' },
};

export function SeverityBadge({ severity }: { severity: AuditEntrySeverity }) {
  const { icon: Icon, className } = STYLE[severity];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold', className)}
      data-testid={`status-severity-${severity}`}
    >
      <Icon className="size-4" aria-hidden="true" />
      {SEVERITY_LABEL[severity]}
    </span>
  );
}
