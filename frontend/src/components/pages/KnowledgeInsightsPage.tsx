import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Flame,
  Info,
  Package,
  RefreshCw,
  Repeat,
  Search,
  Sparkles,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { EMERGING_PATTERNS } from '../../data/demoData';
import { SAMPLE_PRODUCT_MEMORIES } from '../../services/memoryApi';
import type { InsightsResponse, Ticket } from '../../types/support';
import { StatusBadge } from '../ui/StatusBadge';

interface KnowledgeInsightsPageProps {
  tickets: Ticket[];
  insights: InsightsResponse;
  onRefresh: () => void;
  onOpenTicket: (ticketId: number) => void;
  loading: boolean;
}

export function KnowledgeInsightsPage({
  tickets,
  insights,
  onRefresh,
  onOpenTicket,
  loading,
}: KnowledgeInsightsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const q = searchQuery.trim().toLowerCase();

  const recurringTickets = tickets.filter((t) => {
    if (!t.is_recurring) return false;
    if (!q) return true;
    return (
      t.subject.toLowerCase().includes(q) ||
      t.customer.name.toLowerCase().includes(q) ||
      t.product_name.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  const commonProblems = insights.recurring_patterns.filter(
    (p) =>
      !q ||
      p.category.toLowerCase().includes(q) ||
      p.top_resolution.toLowerCase().includes(q),
  );

  const workedMemories = insights.recent_memories.filter(
    (m) =>
      m.outcome === 'worked' &&
      (!q ||
        m.solution_tried.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)),
  );

  const failedMemories = insights.recent_memories.filter(
    (m) =>
      m.outcome === 'failed' &&
      (!q ||
        m.solution_tried.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)),
  );

  const similarPatterns = EMERGING_PATTERNS.filter(
    (pat) =>
      !q ||
      pat.title.toLowerCase().includes(q) ||
      pat.summary.toLowerCase().includes(q),
  );

  const productIssues = SAMPLE_PRODUCT_MEMORIES.filter(
    (pm) =>
      !q ||
      pm.product_name.toLowerCase().includes(q) ||
      pm.affected_versions.toLowerCase().includes(q) ||
      pm.problem_title.toLowerCase().includes(q) ||
      pm.version_specific_notes.toLowerCase().includes(q),
  );

  const maxProblemCount = Math.max(...insights.recurring_patterns.map((p) => p.ticket_count), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-white sm:text-2xl">Knowledge Insights</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Info className="h-3 w-3" />
              Sample Insights + Live Session Tickets
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Consolidated intelligence across customer complaints, proven vs failed troubleshooting
            methods, and product version issues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter insights..."
              className="rounded-xl border border-slate-800 bg-[#0d172e] py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0d172e] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-blue-500/50 hover:text-white cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 1. Most Common Customer Problems & 2. Repeated Support Complaints */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Most Common Customer Problems
                </h2>
                <p className="text-[11px] text-slate-400">
                  Sample historical complaint distribution by category
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3.5">
            {commonProblems.map((prob) => {
              const widthPct = Math.max(12, Math.round((prob.ticket_count / maxProblemCount) * 100));
              return (
                <div key={prob.category} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">{prob.category}</span>
                    <span className="text-slate-400">
                      <strong className="text-white">{prob.ticket_count}</strong> tickets ·{' '}
                      <span className="text-emerald-300">{prob.worked_solutions} solved</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Repeated Support Complaints */}
        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
                <Repeat className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Repeated Support Complaints
                </h2>
                <p className="text-[11px] text-slate-400">
                  Live session tickets flagged as repeat customer or category incidents
                </p>
              </div>
            </div>
            <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
              {recurringTickets.length} active repeats
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {recurringTickets.length === 0 ? (
              <p className="text-xs text-slate-400">No repeated complaints match your search.</p>
            ) : (
              recurringTickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenTicket(t.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#081022] p-3 text-left text-xs transition hover:border-blue-500/40 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-blue-300">#{t.id}</span>
                      <span className="truncate font-semibold text-white">{t.subject}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {t.customer.name} ({t.customer.company}) · {t.product_name}{' '}
                      {t.product_version}
                    </p>
                  </div>
                  <StatusBadge status={t.status} />
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 3. Successful vs 4. Failed Troubleshooting Methods */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Successful Troubleshooting Methods
              </h2>
              <p className="text-[11px] text-slate-400">
                Verified resolutions prioritized in AI recommendations
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {workedMemories.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-[#081022] p-3 text-xs text-slate-400">
                No Hindsight worked methods retrieved yet (configure{' '}
                <code className="text-cyan-300">HINDSIGHT_BASE_URL</code> in{' '}
                <code className="text-cyan-300">backend/.env</code> to load live Hindsight
                memories).
              </p>
            ) : (
              workedMemories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-emerald-300">{m.category}</span>
                    <span className="text-emerald-400/80">Verified Fix</span>
                  </div>
                  <p className="mt-1 font-medium text-white">{m.solution_tried}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{m.summary}</p>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="surface-card rounded-2xl p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Failed Troubleshooting Methods
              </h2>
              <p className="text-[11px] text-slate-400">
                Ineffective steps automatically flagged for agents to avoid
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {failedMemories.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-[#081022] p-3 text-xs text-slate-400">
                No Hindsight failed attempts retrieved yet. Submit unsuccessful resolution
                feedback on a ticket once Hindsight is connected.
              </p>
            ) : (
              failedMemories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-rose-300">{m.category}</span>
                    <span className="text-rose-400/80">Avoid Repeating</span>
                  </div>
                  <p className="mt-1 font-medium text-white">{m.solution_tried}</p>
                  <p className="mt-0.5 text-[11px] text-slate-300/80">{m.summary}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 5. Similar Issue Patterns */}
      <section className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Similar Issue Patterns</h2>
            <p className="text-[11px] text-slate-400">
              Cross-customer clusters showing rising incident velocity (sample pattern detection)
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {similarPatterns.map((pat) => (
            <div
              key={pat.title}
              className="rounded-xl border border-slate-800 bg-[#081022] p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{pat.title}</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  <TrendingUp className="h-3 w-3" />
                  {pat.growth}
                </span>
              </div>
              <p className="mt-2 leading-relaxed text-slate-400">{pat.summary}</p>
              <p className="mt-3 text-[11px] font-medium text-blue-300">
                {pat.affectedCustomers} similar customer reports
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Product Version-Related Issues */}
      <section className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Product Version-Related Issues</h2>
            <p className="text-[11px] text-slate-400">
              Known defects and configuration quirks tied to specific product releases
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {productIssues.map((pm) => (
            <div
              key={pm.id}
              className="rounded-xl border border-slate-800 bg-[#081022] p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-cyan-300">{pm.product_name}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-[#0b152a] px-2.5 py-0.5 font-mono text-[10px] text-slate-200">
                  <Cpu className="h-3 w-3 text-blue-400" />
                  {pm.affected_versions}
                </span>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-white">{pm.problem_title}</h3>
              <p className="mt-1.5 text-slate-400">{pm.version_specific_notes}</p>
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-emerald-200">
                <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{pm.troubleshooting_steps[0]}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
