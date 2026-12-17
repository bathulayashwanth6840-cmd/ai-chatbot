import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  History,
  Mail,
  Ticket as TicketIcon,
  User,
} from 'lucide-react';
import type { CustomerMemoryContext } from '../../services/assistantApi';
import type { MemoryItem } from '../../types/support';
import { StatusBadge } from '../ui/StatusBadge';

interface ContextPanelProps {
  context: CustomerMemoryContext;
  highlightedMemories: MemoryItem[];
  onOpenTicket: (ticketId: number) => void;
}

export function ContextPanel({
  context,
  highlightedMemories,
  onOpenTicket,
}: ContextPanelProps) {
  const {
    customer,
    previousComplaints,
    successfulSolutions,
    failedSolutions,
    relevantMemories,
    hindsightAvailable,
  } = context;

  const displayedMemories =
    highlightedMemories.length > 0 ? highlightedMemories : relevantMemories;

  return (
    <aside className="surface-card flex flex-col overflow-hidden rounded-2xl">
      {/* Live Hindsight Status Header */}
      <div className="border-b border-slate-800/80 bg-[#0b1427] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Memory Context Panel</h2>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              hindsightAvailable
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            <Database className="h-3 w-3" />
            {hindsightAvailable ? 'Live Hindsight' : 'Hindsight Unavailable'}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Real customer tickets and verified Hindsight memories scoped to {customer.name}.
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* 1. Selected Customer */}
        <section className="rounded-xl border border-slate-800 bg-[#081022] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-300">
            Selected Customer
          </p>
          <div className="mt-2 flex items-start justify-between gap-2">
            <div className="space-y-1 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-white">
                <User className="h-3.5 w-3.5 text-blue-400" />
                {customer.name}
              </p>
              <p className="flex items-center gap-1.5 text-slate-400">
                <Mail className="h-3 w-3 text-slate-500" />
                {customer.email}
              </p>
              <p className="flex items-center gap-1.5 text-slate-400">
                <Building2 className="h-3 w-3 text-slate-500" />
                {customer.company} · {customer.plan}
              </p>
            </div>
            <span className="rounded-lg bg-blue-500/15 px-2 py-1 text-[10px] font-semibold text-blue-300">
              {previousComplaints.length} tickets
            </span>
          </div>
        </section>

        {/* 2. Previous Complaints */}
        <section className="rounded-xl border border-slate-800 bg-[#081022] p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <TicketIcon className="h-3.5 w-3.5 text-blue-400" />
            Previous Complaints ({previousComplaints.length})
          </p>

          {previousComplaints.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No prior complaints for this customer.</p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {previousComplaints.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket.id)}
                  className="w-full rounded-lg border border-slate-800 bg-[#0b152a] p-2.5 text-left text-xs transition hover:border-blue-500/40 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-blue-300">#{ticket.id}</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <p className="mt-1 line-clamp-1 font-medium text-slate-100">{ticket.subject}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {ticket.product_name} {ticket.product_version}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 3. Previously Successful Solutions */}
        <section className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Previously Successful Solutions ({successfulSolutions.length})
          </p>

          {successfulSolutions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">
              No verified successful solutions stored in Hindsight yet.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {successfulSolutions.map((m) => (
                <li
                  key={m.id}
                  className="rounded-lg border border-emerald-500/20 bg-[#08131d] p-2.5 text-xs text-slate-200"
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] text-emerald-300">
                    <span>{m.scope === 'customer' ? 'Customer History' : 'Shared Org'}</span>
                    {m.ticket_id && <span className="font-mono">Ticket #{m.ticket_id}</span>}
                  </div>
                  {m.solution_tried}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 4. Failed Solutions */}
        <section className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Failed Solutions ({failedSolutions.length})
          </p>

          {failedSolutions.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">No failed attempts stored in Hindsight yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {failedSolutions.map((m) => (
                <li
                  key={m.id}
                  className="rounded-lg border border-rose-500/20 bg-[#180d17] p-2.5 text-xs text-rose-100"
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] text-rose-300">
                    <span>{m.scope === 'customer' ? 'Customer History' : 'Shared Org'}</span>
                    {m.ticket_id && <span className="font-mono">Ticket #{m.ticket_id}</span>}
                  </div>
                  {m.solution_tried}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5. Relevant Historical Memories */}
        <section className="rounded-xl border border-slate-800 bg-[#081022] p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            <History className="h-3.5 w-3.5" />
            Relevant Historical Memories ({displayedMemories.length})
          </p>

          {displayedMemories.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              No historical memories found in Hindsight for this customer or query.
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {displayedMemories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-slate-800 bg-[#0b152a] p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <span className="inline-flex items-center gap-1 font-mono text-cyan-300">
                      <Database className="h-3 w-3" />
                      {m.scope === 'customer' ? `Customer #${m.customer_id}` : m.scope ?? m.bank_id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {m.ticket_id && (
                        <button
                          type="button"
                          onClick={() => onOpenTicket(m.ticket_id!)}
                          className="rounded bg-blue-500/15 px-1.5 py-0.5 font-mono text-blue-300 hover:text-white cursor-pointer"
                        >
                          Ticket #{m.ticket_id}
                        </button>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
                          m.outcome === 'worked'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : m.outcome === 'failed'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        {m.outcome}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{m.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
