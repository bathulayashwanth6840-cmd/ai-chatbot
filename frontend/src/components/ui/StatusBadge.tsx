import type { TicketPriority, TicketStatus } from '../../types/support';

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  urgent: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  high: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  medium: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  low: 'border-slate-600/40 bg-slate-700/30 text-slate-300',
};

const STATUS_STYLES: Record<TicketStatus, { label: string; cls: string }> = {
  open: {
    label: 'Open',
    cls: 'border-blue-500/30 bg-blue-500/15 text-blue-300',
  },
  in_progress: {
    label: 'In Progress',
    cls: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  },
  resolved: {
    label: 'Resolved',
    cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
};

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.open;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}
