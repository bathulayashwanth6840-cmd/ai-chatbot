import { Plus, Search } from 'lucide-react';
import type {
  AISuggestionResponse,
  MessageSender,
  Ticket,
  TicketFilter,
  TicketStatus,
} from '../../types/support';
import { RecentTicketsTable } from '../tickets/RecentTicketsTable';
import { TicketDetailView } from '../tickets/TicketDetailView';

interface SupportTicketsPageProps {
  tickets: Ticket[];
  allTickets: Ticket[];
  openedTicketId: number | null;
  onOpenTicket: (ticketId: number) => void;
  onCloseTicket: () => void;
  ticketFilter: TicketFilter;
  onTicketFilterChange: (filter: TicketFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenNewTicketModal: () => void;
  onUpdateStatus: (ticketId: number, status: TicketStatus) => Promise<void>;
  onAssignAgent: (ticketId: number, agentName: string) => void;
  onSendMessage: (ticketId: number, sender: MessageSender, content: string) => Promise<void>;
  suggestion: AISuggestionResponse | null;
  loadingSuggestion: boolean;
  onGenerateSuggestion: () => Promise<void>;
  onSubmitResolutionFeedback: (
    ticketId: number,
    outcome: 'successful' | 'unsuccessful',
    notes: string,
  ) => Promise<{ memory_retained?: boolean; memory_error?: string | null }>;
}

const FILTER_OPTIONS: Array<{ label: string; value: TicketFilter }> = [
  { label: 'All tickets', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'High Priority', value: 'high_priority' },
];

export function SupportTicketsPage({
  tickets,
  allTickets,
  openedTicketId,
  onOpenTicket,
  onCloseTicket,
  ticketFilter,
  onTicketFilterChange,
  searchQuery,
  onSearchChange,
  onOpenNewTicketModal,
  onUpdateStatus,
  onAssignAgent,
  onSendMessage,
  suggestion,
  loadingSuggestion,
  onGenerateSuggestion,
  onSubmitResolutionFeedback,
}: SupportTicketsPageProps) {
  const openedTicket =
    openedTicketId !== null
      ? allTickets.find((t) => t.id === openedTicketId) ?? null
      : null;

  if (openedTicket) {
    return (
      <TicketDetailView
        ticket={openedTicket}
        allTickets={allTickets}
        suggestion={suggestion}
        loadingSuggestion={loadingSuggestion}
        onBackToList={onCloseTicket}
        onOpenTicket={onOpenTicket}
        onUpdateStatus={onUpdateStatus}
        onAssignAgent={onAssignAgent}
        onSendMessage={onSendMessage}
        onGenerateSuggestion={onGenerateSuggestion}
        onSubmitResolutionFeedback={onSubmitResolutionFeedback}
      />
    );
  }

  const counts: Record<TicketFilter, number> = {
    all: allTickets.length,
    open: allTickets.filter((t) => t.status === 'open').length,
    in_progress: allTickets.filter((t) => t.status === 'in_progress').length,
    resolved: allTickets.filter((t) => t.status === 'resolved').length,
    high_priority: allTickets.filter(
      (t) => t.priority === 'high' || t.priority === 'urgent',
    ).length,
  };

  return (
    <div className="space-y-5">
      {/* Header + Create New Ticket Button */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Support Tickets</h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Search, filter, inspect customer history, update statuses, and record resolution
            feedback.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewTicketModal}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Create New Ticket
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="surface-card flex flex-col gap-3 rounded-2xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by ID, customer, issue, product, or agent..."
            className="w-full rounded-xl border border-slate-800 bg-[#070d19] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = ticketFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onTicketFilterChange(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-800 bg-[#070d19] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-blue-500/40 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {counts[opt.value]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Searchable Tickets Table */}
      <RecentTicketsTable
        tickets={tickets}
        onSelectTicket={onOpenTicket}
        title={`All Support Tickets (${tickets.length})`}
        subtitle="Click any row to open full issue description, history, AI resolution, and feedback"
      />
    </div>
  );
}
