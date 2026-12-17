import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  Building2,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  History,
  Loader2,
  Mail,
  Package,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  User,
  UserCheck,
} from 'lucide-react';
import type {
  AISuggestionResponse,
  MessageSender,
  Ticket,
  TicketStatus,
} from '../../types/support';
import { PriorityBadge, StatusBadge } from '../ui/StatusBadge';

interface TicketDetailViewProps {
  ticket: Ticket;
  allTickets: Ticket[];
  suggestion: AISuggestionResponse | null;
  loadingSuggestion: boolean;
  onBackToList: () => void;
  onOpenTicket: (ticketId: number) => void;
  onUpdateStatus: (ticketId: number, status: TicketStatus) => Promise<void>;
  onAssignAgent: (ticketId: number, agentName: string) => void;
  onSendMessage: (ticketId: number, sender: MessageSender, content: string) => Promise<void>;
  onGenerateSuggestion: () => Promise<void>;
  onSubmitResolutionFeedback: (
    ticketId: number,
    outcome: 'successful' | 'unsuccessful',
    notes: string,
  ) => Promise<{ memory_retained?: boolean; memory_error?: string | null }>;
}

const TEAM_AGENTS = ['Aarav Mehta', 'Maya Lin', 'Noah Brooks', 'Chloe Kim'];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TicketDetailView({
  ticket,
  allTickets,
  suggestion,
  loadingSuggestion,
  onBackToList,
  onOpenTicket,
  onUpdateStatus,
  onAssignAgent,
  onSendMessage,
  onGenerateSuggestion,
  onSubmitResolutionFeedback,
}: TicketDetailViewProps) {
  const [replyText, setReplyText] = useState('');
  const [senderRole, setSenderRole] = useState<'agent' | 'customer'>('agent');
  const [sending, setSending] = useState(false);

  const [feedbackChoice, setFeedbackChoice] = useState<'successful' | 'unsuccessful' | null>(
    null,
  );
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [feedbackConfirmation, setFeedbackConfirmation] = useState<string | null>(null);

  useEffect(() => {
    setFeedbackChoice(null);
    setFeedbackNotes('');
    setFeedbackConfirmation(null);
    setReplyText('');
  }, [ticket.id]);

  // Previous tickets for the same customer
  const previousCustomerTickets = allTickets.filter(
    (t) =>
      t.id !== ticket.id &&
      (t.customer_id === ticket.customer_id ||
        t.customer.email.toLowerCase() === ticket.customer.email.toLowerCase()),
  );

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await onSendMessage(ticket.id, senderRole, replyText.trim());
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackChoice) return;
    setSavingFeedback(true);
    setFeedbackConfirmation(null);
    try {
      const fbRes = await onSubmitResolutionFeedback(
        ticket.id,
        feedbackChoice,
        feedbackNotes.trim(),
      );
      if (fbRes?.memory_retained) {
        setFeedbackConfirmation(
          feedbackChoice === 'successful'
            ? 'Marked Successful and confirmed retained in Hindsight memory.'
            : 'Marked Unsuccessful and retained in Hindsight so agents avoid repeating it.',
        );
      } else {
        setFeedbackConfirmation(
          `Saved to database. Hindsight retain did not run (${
            fbRes?.memory_error || 'Hindsight unconfigured'
          }).`,
        );
      }
      setFeedbackNotes('');
      setFeedbackChoice(null);
    } finally {
      setSavingFeedback(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Status Bar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="min-w-0 space-y-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All Tickets
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-blue-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-300">
              #{ticket.id}
            </span>
            <h1 className="text-lg font-bold text-white sm:text-xl">{ticket.subject}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#081022] px-2.5 py-1 text-slate-200">
              <Package className="h-3.5 w-3.5 text-cyan-400" />
              {ticket.product_name} · <span className="font-mono">{ticket.product_version}</span>
            </span>
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} />
            <span>Updated {formatDateTime(ticket.updated_at)}</span>
          </div>
        </div>

        {/* Status Update Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-slate-400">Status:</label>
          <select
            aria-label="Update ticket status"
            value={ticket.status}
            onChange={(e) => onUpdateStatus(ticket.id, e.target.value as TicketStatus)}
            className="rounded-xl border border-slate-700 bg-[#081022] px-3 py-2 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none cursor-pointer"
          >
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>

          {ticket.status !== 'resolved' ? (
            <button
              type="button"
              onClick={() => onUpdateStatus(ticket.id, 'resolved')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Resolved
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUpdateStatus(ticket.id, 'open')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-500/50 hover:text-white cursor-pointer"
            >
              Reopen Ticket
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Detail Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Left 2 Columns: Description + Conversation + Resolution Feedback */}
        <div className="space-y-5 xl:col-span-2">
          {/* Complete Issue Description */}
          <section className="surface-card rounded-2xl p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-300">
              Complete Issue Description
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
              {ticket.description}
            </p>
          </section>

          {/* Conversation Thread + Reply Composer */}
          <section className="surface-card overflow-hidden rounded-2xl">
            <div className="border-b border-slate-800/80 bg-[#0b1427] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-white">Conversation Thread</h2>
            </div>

            <div className="max-h-96 space-y-4 overflow-y-auto bg-[#070d1b]/60 p-5">
              {ticket.messages.map((msg) => {
                const isCustomer = msg.sender === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                  >
                    <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-medium">
                        {isCustomer ? ticket.customer.name : ticket.assigned_agent}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(msg.created_at)}
                      </span>
                    </div>
                    <div
                      className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isCustomer
                          ? 'rounded-tl-sm border border-slate-700/80 bg-[#111c36] text-slate-100'
                          : 'rounded-tr-sm bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleReplySubmit}
              className="border-t border-slate-800/80 bg-[#0b1427] p-4"
            >
              <div className="mb-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSenderRole('agent')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    senderRole === 'agent'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Agent Reply
                </button>
                <button
                  type="button"
                  onClick={() => setSenderRole('customer')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    senderRole === 'customer'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Simulate Customer Follow-up
                </button>
              </div>

              <div className="flex gap-2.5">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply or insert the AI suggested resolution..."
                  className="flex-1 resize-none rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 self-end rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </section>

          {/* Resolution Feedback Section */}
          <section className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Resolution Feedback</h2>
                <p className="text-xs text-slate-400">
                  Record whether the applied troubleshooting solution worked so SupportIQ learns.
                </p>
              </div>
            </div>

            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setFeedbackChoice('successful')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                    feedbackChoice === 'successful'
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  <ThumbsUp className="h-4 w-4" />
                  Solution successful
                </button>

                <button
                  type="button"
                  onClick={() => setFeedbackChoice('unsuccessful')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                    feedbackChoice === 'unsuccessful'
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  <ThumbsDown className="h-4 w-4" />
                  Solution unsuccessful
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Additional notes
                </label>
                <textarea
                  rows={2}
                  value={feedbackNotes}
                  onChange={(e) => setFeedbackNotes(e.target.value)}
                  placeholder="Describe what worked, what failed, or configuration details to remember..."
                  className="w-full rounded-xl border border-slate-800 bg-[#070d19] p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  {feedbackConfirmation && (
                    <span className="text-xs font-medium text-emerald-300">
                      {feedbackConfirmation}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!feedbackChoice || savingFeedback}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 cursor-pointer"
                >
                  {savingFeedback ? 'Saving Feedback...' : 'Save Resolution Feedback'}
                </button>
              </div>
            </form>

            {ticket.feedback_history && ticket.feedback_history.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-800 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recorded Feedback ({ticket.feedback_history.length})
                </p>
                {ticket.feedback_history.map((fb) => (
                  <div
                    key={fb.id}
                    className={`rounded-xl border p-3 text-xs ${
                      fb.outcome === 'successful'
                        ? 'border-emerald-500/25 bg-emerald-500/10'
                        : 'border-rose-500/25 bg-rose-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-semibold ${
                          fb.outcome === 'successful' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {fb.outcome === 'successful'
                          ? 'Solution Successful'
                          : 'Solution Unsuccessful'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {fb.submitted_by} · {formatDateTime(fb.created_at)}
                      </span>
                    </div>
                    {fb.notes && <p className="mt-1 text-slate-200">{fb.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Customer Details, Assigned Agent, History, AI Suggested Resolution */}
        <div className="space-y-5">
          {/* Customer Details & Assigned Agent */}
          <section className="surface-card space-y-4 rounded-2xl p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Customer Details & Assignment
            </h2>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2.5 text-slate-200">
                <User className="h-4 w-4 text-blue-400" />
                <span className="font-semibold text-white">{ticket.customer.name}</span>
                <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                  {ticket.customer.plan}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-400">
                <Mail className="h-4 w-4 text-slate-500" />
                <span>{ticket.customer.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-400">
                <Building2 className="h-4 w-4 text-slate-500" />
                <span>{ticket.customer.company}</span>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
                Assigned Agent
              </label>
              <select
                value={ticket.assigned_agent}
                onChange={(e) => onAssignAgent(ticket.id, e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                {TEAM_AGENTS.map((agent) => (
                  <option key={agent} value={agent}>
                    {agent}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* AI Suggested Resolution */}
          <section className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-white">AI Suggested Resolution</h2>
              </div>
              <button
                type="button"
                onClick={onGenerateSuggestion}
                disabled={loadingSuggestion}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer"
              >
                {loadingSuggestion ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                {suggestion ? 'Refresh' : 'Generate'}
              </button>
            </div>

            {!suggestion ? (
              <p className="mt-3 text-xs text-slate-400">
                Click <strong>Generate</strong> to recall Hindsight memory and synthesize a fix.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      suggestion.memory_status === 'memory_retrieved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : suggestion.memory_status === 'no_relevant_memory'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {suggestion.memory_status === 'memory_retrieved'
                      ? `Hindsight Memory Used (${suggestion.recalled_memories.length})`
                      : suggestion.memory_status === 'no_relevant_memory'
                        ? 'No Relevant Hindsight Memory'
                        : 'Hindsight Unavailable (No Memory)'}
                  </span>
                  <span className="text-[10px] text-slate-400">{suggestion.llm_provider}</span>
                </div>

                <div className="rounded-xl border border-blue-500/25 bg-[#081022] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-blue-300">Root Cause</span>
                    <span className="font-semibold text-cyan-300">
                      {Math.round(suggestion.confidence * 100)}% match
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{suggestion.root_cause_hypothesis}</p>
                </div>

                {suggestion.recalled_memories.length > 0 && (
                  <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      Recalled Hindsight Sources ({suggestion.recalled_memories.length})
                    </p>
                    <div className="mt-2 space-y-2">
                      {suggestion.recalled_memories.map((mem) => (
                        <div
                          key={mem.id}
                          className="rounded-lg border border-slate-800/90 bg-[#070d1b] p-2.5 text-[11px]"
                        >
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            {mem.ticket_id != null ? (
                              <button
                                type="button"
                                onClick={() => onOpenTicket(mem.ticket_id!)}
                                className="rounded-md border border-blue-500/30 bg-blue-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer"
                              >
                                Ticket #{mem.ticket_id}
                              </button>
                            ) : (
                              <span className="rounded-md border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 text-[10px] text-slate-400">
                                No Ticket ID
                              </span>
                            )}
                            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                              {mem.scope === 'customer'
                                ? `Customer #${mem.customer_id} Private`
                                : mem.scope === 'organization'
                                  ? 'Shared Org'
                                  : 'Product Knowledge'}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                mem.outcome === 'worked'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : mem.outcome === 'failed'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-slate-700/60 text-slate-300'
                              }`}
                            >
                              {mem.outcome}
                            </span>
                          </div>
                          <p className="leading-relaxed text-slate-300">{mem.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {suggestion.recommended_steps.length > 0 && (
                  <div>
                    <p className="font-semibold text-emerald-300">Recommended Steps</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {suggestion.recommended_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {suggestion.avoid_steps.length > 0 && (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5">
                    <p className="flex items-center gap-1 font-semibold text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Avoid (Failed Previously)
                    </p>
                    <ul className="mt-1 space-y-1 text-rose-200">
                      {suggestion.avoid_steps.map((step, idx) => (
                        <li key={idx}>• {step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <p className="font-semibold text-slate-300">Draft Reply</p>
                  <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-800 bg-[#070d19] p-2.5 text-slate-300">
                    {suggestion.suggested_reply}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReplyText(suggestion.suggested_reply)}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/15 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25 cursor-pointer"
                  >
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Insert Draft into Reply
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Previous Ticket History */}
          <section className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-white">
                Previous Ticket History ({previousCustomerTickets.length})
              </h2>
            </div>

            {previousCustomerTickets.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">
                No prior tickets found for {ticket.customer.name}.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {previousCustomerTickets.map((prev) => (
                  <button
                    key={prev.id}
                    type="button"
                    onClick={() => onOpenTicket(prev.id)}
                    className="w-full rounded-xl border border-slate-800 bg-[#081022] p-3 text-left text-xs transition hover:border-blue-500/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-300">#{prev.id}</span>
                      <StatusBadge status={prev.status} />
                    </div>
                    <p className="mt-1 font-semibold text-slate-100">{prev.subject}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {prev.product_name} {prev.product_version} · {formatDateTime(prev.updated_at)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
