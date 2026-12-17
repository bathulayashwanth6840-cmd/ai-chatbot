import { ArrowUpRight, Repeat } from 'lucide-react';
import type { Ticket } from '../../types/support';
import { PriorityBadge, StatusBadge } from '../ui/StatusBadge';

interface RecentTicketsTableProps {
  tickets: Ticket[];
  onSelectTicket: (ticketId: number) => void;
  title?: string;
  subtitle?: string;
  onViewAll?: () => void;
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RecentTicketsTable({
  tickets,
  onSelectTicket,
  title = 'Recent Tickets',
  subtitle = 'Click any ticket row to inspect complete issue details, history, and AI resolution',
  onViewAll,
}: RecentTicketsTableProps) {
  return (
    <section className="surface-card overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-blue-300 transition hover:border-blue-500/50 hover:text-white cursor-pointer"
          >
            Open Support Tickets
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="bg-[#091224] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3">Ticket ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Issue</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assigned Agent</th>
              <th className="px-5 py-3 text-right">Date</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/70 text-xs">
            {tickets.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                  No tickets match your current search or filter.
                </td>
              </tr>
            ) : (
              tickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  onClick={() => onSelectTicket(ticket.id)}
                  className="group transition hover:bg-blue-500/10 cursor-pointer"
                >
                  <td className="px-5 py-3.5 font-mono font-semibold text-blue-300">
                    #{ticket.id}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-100">{ticket.customer.name}</div>
                    <div className="text-[11px] text-slate-400">{ticket.customer.email}</div>
                  </td>

                  <td className="max-w-xs px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-slate-100 group-hover:text-white">
                        {ticket.subject}
                      </span>
                      {ticket.is_recurring && (
                        <span
                          title="Recurring issue detected in Hindsight"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300"
                        >
                          <Repeat className="h-2.5 w-2.5" />
                          Repeat
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {ticket.product_name} {ticket.product_version}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <PriorityBadge priority={ticket.priority} />
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusBadge status={ticket.status} />
                  </td>

                  <td className="px-4 py-3.5 text-slate-300">{ticket.assigned_agent}</td>

                  <td className="px-5 py-3.5 text-right text-slate-400">
                    {formatShortDate(ticket.updated_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
