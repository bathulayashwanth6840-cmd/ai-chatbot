import {
  AlertOctagon,
  CheckCircle2,
  Flame,
  Inbox,
  Repeat,
  Smile,
  Sparkles,
  Ticket as TicketIcon,
  TrendingUp,
} from 'lucide-react';
import { EMERGING_PATTERNS } from '../../data/demoData';
import type { InsightsResponse, Ticket } from '../../types/support';
import { DashboardCharts } from '../charts/DashboardCharts';
import { RecentTicketsTable } from '../tickets/RecentTicketsTable';
import { KpiCard } from '../ui/KpiCard';

interface OverviewPageProps {
  tickets: Ticket[];
  insights: InsightsResponse;
  theme?: 'dark' | 'light';
  onSelectTicket: (ticketId: number) => void;
  onOpenTicketsPage: () => void;
  onOpenInsightsPage: () => void;
}

export function OverviewPage({
  tickets,
  insights,
  theme = 'dark',
  onSelectTicket,
  onOpenTicketsPage,
  onOpenInsightsPage,
}: OverviewPageProps) {
  const openOnlyCount = tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved').length;
  const liveResolutionRate = tickets.length
    ? Math.round((resolvedCount / tickets.length) * 100)
    : 0;
  const feedbackTotal = tickets.reduce((s, t) => s + (t.feedback_history?.length ?? 0), 0);

  const workedMemories = insights.recent_memories.filter((m) => m.outcome === 'worked');
  const failedMemories = insights.recent_memories.filter((m) => m.outcome === 'failed');

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Enterprise Support Overview
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Live SQLite ticket counts combined with clearly labelled sample trend charts.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenInsightsPage}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-300 transition hover:bg-blue-500/20 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Explore Knowledge Insights
        </button>
      </div>

      {/* 5 KPI Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title="Total Tickets"
          value={tickets.length}
          subtitle="Matches ticket table"
          trend={`${openOnlyCount + inProgressCount} active`}
          icon={<TicketIcon className="h-5 w-5" />}
          accentClass="from-blue-500/25 to-blue-600/5 text-blue-400"
        />
        <KpiCard
          title="Open Tickets"
          value={openOnlyCount}
          subtitle={`${inProgressCount} in progress`}
          trend={`${tickets.filter((t) => t.priority === 'high' || t.priority === 'urgent').length} high priority`}
          trendPositive={false}
          icon={<Inbox className="h-5 w-5" />}
          accentClass="from-amber-500/25 to-amber-600/5 text-amber-300"
        />
        <KpiCard
          title="Resolved Tickets"
          value={resolvedCount}
          subtitle="Live closed tickets"
          trend={`${liveResolutionRate}% rate`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentClass="from-emerald-500/25 to-emerald-600/5 text-emerald-400"
        />
        <KpiCard
          title="Resolution Feedback"
          value={feedbackTotal}
          subtitle="Saved feedback entries"
          trend={insights.hindsight_available ? 'Hindsight synced' : 'SQLite stored'}
          icon={<Sparkles className="h-5 w-5" />}
          accentClass="from-indigo-500/25 to-indigo-600/5 text-indigo-300"
        />
        <KpiCard
          title="Customer Satisfaction"
          value="96.4%"
          subtitle="Sample benchmark CSAT"
          trend="Sample metric"
          icon={<Smile className="h-5 w-5" />}
          accentClass="from-cyan-500/25 to-cyan-600/5 text-cyan-300"
        />
      </div>

      {/* 4 Dashboard Charts */}
      <DashboardCharts recurringPatterns={insights.recurring_patterns} theme={theme} />

      {/* Recent Tickets Table */}
      <RecentTicketsTable
        tickets={tickets.slice(0, 6)}
        onSelectTicket={onSelectTicket}
        onViewAll={onOpenTicketsPage}
      />

      {/* AI Insights Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">AI & Hindsight Insights</h2>
            <p className="text-xs text-slate-400">
              What SupportIQ has learned from past customer conversations and outcomes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Frequently Reported Issues */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                <Repeat className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Frequently Reported Issues</h3>
            </div>
            <div className="mt-4 space-y-2.5">
              {insights.recurring_patterns.slice(0, 3).map((item) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#081022] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-100">{item.category}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {item.open_count} currently active
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-500/15 px-2.5 py-1 font-semibold text-blue-300">
                    {item.ticket_count} reports
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Previously Successful Resolutions */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">
                Previously Successful Resolutions
              </h3>
            </div>
            <div className="mt-4 space-y-2.5">
              {workedMemories.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-[#081022] p-3 text-xs text-slate-400">
                  No Hindsight worked memories retrieved yet (configure{' '}
                  <code className="text-cyan-300">HINDSIGHT_BASE_URL</code> in{' '}
                  <code className="text-cyan-300">backend/.env</code> to enable live recall).
                </p>
              ) : (
                workedMemories.slice(0, 3).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-emerald-300">{mem.category}</span>
                      <span className="text-[10px] uppercase text-emerald-400/80">
                        Verified Fix
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-100">{mem.solution_tried}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Failed Troubleshooting Attempts */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
                <AlertOctagon className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">
                Failed Troubleshooting Attempts
              </h3>
            </div>
            <div className="mt-4 space-y-2.5">
              {failedMemories.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-[#081022] p-3 text-xs text-slate-400">
                  No Hindsight failed attempts retrieved yet. Record unsuccessful resolutions on
                  any ticket once Hindsight is connected.
                </p>
              ) : (
                failedMemories.slice(0, 3).map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-rose-500/25 bg-rose-500/5 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-rose-300">{mem.category}</span>
                      <span className="text-[10px] uppercase text-rose-400/80">
                        Do Not Repeat
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-100">{mem.solution_tried}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{mem.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Emerging Issue Patterns */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                <Flame className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-white">Emerging Issue Patterns</h3>
            </div>
            <div className="mt-4 space-y-2.5">
              {EMERGING_PATTERNS.map((pat) => (
                <div
                  key={pat.title}
                  className="rounded-xl border border-slate-800/80 bg-[#081022] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">{pat.title}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                      <TrendingUp className="h-3 w-3" />
                      {pat.growth}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{pat.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
