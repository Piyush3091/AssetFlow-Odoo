import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: 'bg-status-available',
  ALLOCATED: 'bg-status-allocated',
  RESERVED: 'bg-status-reserved',
  UNDER_MAINTENANCE: 'bg-status-maintenance',
  LOST: 'bg-status-lost',
  RETIRED: 'bg-status-retired',
  DISPOSED: 'bg-status-disposed',
};

export function StatusBadge({ status }: { status: string }) {
  const dotColor = STATUS_STYLES[status] ?? 'bg-ink-faint';
  const label = status.replaceAll('_', ' ').toLowerCase();

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted capitalize">
      <span className={cn('status-dot', dotColor)} />
      {label}
    </span>
  );
}
