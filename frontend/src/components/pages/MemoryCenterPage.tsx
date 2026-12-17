import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  Database,
  History,
  Info,
  Layers,
  Package,
  Repeat,
  Search,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import {
  SAMPLE_CUSTOMER_PREFERENCES,
  SAMPLE_HINDSIGHT_OPERATIONS,
  SAMPLE_PRODUCT_MEMORIES,
  USE_REAL_HINDSIGHT_API,
  memoryApi,
} from '../../services/memoryApi';
import type {
  Customer,
  HindsightOperation,
  InsightsResponse,
  MemoryItem,
  MemoryOutcome,
  ProductMemoryRecord,
  Ticket,
} from '../../types/support';
import { HindsightWorkflow } from '../memory/HindsightWorkflow';
import { MemoryActivityPanel } from '../memory/MemoryActivityPanel';
import { StatusBadge } from '../ui/StatusBadge';

interface MemoryCenterPageProps {
  customers: Customer[];
  tickets: Ticket[];
  memories: MemoryItem[];
  insights: InsightsResponse;
  memoryProvider: string;
  onOpenTicket: (ticketId: number) => void;
}

type MemorySectionTab = 'all' | 'customer' | 'organizational' | 'product';

export function MemoryCenterPage({
  customers,
  tickets,
  memories,
  insights,
  memoryProvider,
  onOpenTicket,
}: MemoryCenterPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<MemoryOutcome | 'all'>('all');
  const [activeSection, setActiveSection] = useState<MemorySectionTab>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(customers[0]?.id ?? 1);
  const [operations, setOperations] = useState<HindsightOperation[]>(
    SAMPLE_HINDSIGHT_OPERATIONS,
  );
  const [productMemories, setProductMemories] = useState<ProductMemoryRecord[]>(
    SAMPLE_PRODUCT_MEMORIES,
  );

  useEffect(() => {
    memoryApi.fetchOperations().then(setOperations).catch(() => {});
    memoryApi.fetchProductMemories().then(setProductMemories).catch(() => {});
  }, []);

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) ?? customers[0];

  const q = searchQuery.trim().toLowerCase();

  // Filter Customer Memory items
  const customerTickets = useMemo(() => {
    const base = tickets.filter(
      (t) =>
        t.customer_id === selectedCustomer.id ||
        t.customer.email.toLowerCase() === selectedCustomer.email.toLowerCase(),
    );
    if (!q) return base;
    return base.filter(
      (t) =>
        t.subject.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.product_name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q),
    );
  }, [tickets, selectedCustomer, q]);

  const customerMemories = useMemo(() => {
    return memories.filter((m) => {
      const belongsToCustomer =
        m.customer_id === selectedCustomer.id ||
        customerTickets.some((t) => t.category === m.category);
      if (!belongsToCustomer) return false;
      if (outcomeFilter !== 'all' && m.outcome !== outcomeFilter) return false;
      if (q) {
        return (
          m.solution_tried.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [memories, selectedCustomer.id, customerTickets, outcomeFilter, q]);

  const customerProfile = SAMPLE_CUSTOMER_PREFERENCES.find(
    (p) => p.customer_id === selectedCustomer.id,
  );

  const filteredCustomerPrefs = useMemo(() => {
    const prefs = customerProfile?.preferences ?? [
      'Prefers concise resolution summaries and proactive status updates',
    ];
    if (!q) return prefs;
    const matched = prefs.filter((p) => p.toLowerCase().includes(q));
    return matched.length ? matched : prefs;
  }, [customerProfile, q]);

  // Filter Organizational Memory items
  const orgPatterns = useMemo(() => {
    if (!q) return insights.recurring_patterns;
    return insights.recurring_patterns.filter(
      (p) =>
        p.category.toLowerCase().includes(q) ||
        p.top_resolution.toLowerCase().includes(q),
    );
  }, [insights.recurring_patterns, q]);

  const orgMemories = useMemo(() => {
    return memories.filter((m) => {
      if (outcomeFilter !== 'all' && m.outcome !== outcomeFilter) return false;
      if (!q) return true;
      return (
        m.solution_tried.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [memories, outcomeFilter, q]);

  // Filter Product Memory items
  const filteredProductMemories = useMemo(() => {
    if (!q) return productMemories;
    return productMemories.filter(
      (pm) =>
        pm.product_name.toLowerCase().includes(q) ||
        pm.affected_versions.toLowerCase().includes(q) ||
        pm.problem_title.toLowerCase().includes(q) ||
        pm.version_specific_notes.toLowerCase().includes(q) ||
        pm.troubleshooting_steps.some((s) => s.toLowerCase().includes(q)),
    );
  }, [productMemories, q]);

  const totalSearchMatches =
    customerMemories.length + orgPatterns.length + filteredProductMemories.length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              Hindsight Memory Center
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Info className="h-3 w-3" />
              {USE_REAL_HINDSIGHT_API
                ? `Live (${memoryProvider})`
                : 'Sample Records · Ready for Hindsight API'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Demonstrates how Hindsight’s persistent Customer, Organizational, and Product memory
            banks power SupportIQ’s AI recommendations.
          </p>
        </div>
      </div>

      {/* Visual Workflow */}
      <HindsightWorkflow />

      {/* Memory Search Interface */}
      <section className="surface-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search across Customer, Organizational & Product memories (e.g. Okta, HMAC, v4.8.2)..."
              className="w-full rounded-xl border border-slate-800 bg-[#070d19] py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Section filter */}
            <div className="flex rounded-xl border border-slate-800 bg-[#070d19] p-0.5 text-xs">
              {(
                [
                  { id: 'all', label: 'All Tiers' },
                  { id: 'customer', label: 'Customer' },
                  { id: 'organizational', label: 'Org' },
                  { id: 'product', label: 'Product' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                    activeSection === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Outcome filter */}
            <div className="flex gap-1">
              {(['all', 'worked', 'failed'] as const).map((outcome) => (
                <button
                  key={outcome}
                  type="button"
                  onClick={() => setOutcomeFilter(outcome)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                    outcomeFilter === outcome
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-800 bg-[#070d19] text-slate-400 hover:text-white'
                  }`}
                >
                  {outcome}
                </button>
              ))}
            </div>
          </div>
        </div>

        {searchQuery.trim() && (
          <p className="mt-2.5 text-xs text-blue-300">
            Found <strong>{totalSearchMatches}</strong> matching memory records for &ldquo;
            {searchQuery}&rdquo;.
          </p>
        )}
      </section>

      {/* Memory Activity Panel */}
      <MemoryActivityPanel operations={operations} totalMemories={insights.total_memories} />

      {/* SECTION 1: CUSTOMER MEMORY */}
      {(activeSection === 'all' || activeSection === 'customer') && (
        <section className="surface-card space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                <User className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">1. Customer Memory</h2>
                  <span className="rounded bg-blue-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-300">
                    bank: supportiq-customer-{selectedCustomer.id}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Per-customer history, past complaints, proven vs failed fixes, and communication
                  preferences.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="memory-customer-select"
                className="text-xs font-medium text-slate-400"
              >
                Inspect Customer:
              </label>
              <select
                id="memory-customer-select"
                value={selectedCustomer.id}
                onChange={(e) => setSelectedCustomerId(Number(e.target.value))}
                className="rounded-xl border border-slate-700 bg-[#070d19] px-3 py-1.5 text-xs font-semibold text-white focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.company})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Interaction History & Preferences */}
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#081022] p-4">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  <History className="h-3.5 w-3.5" />
                  Customer Interaction History
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
                  {(customerProfile?.interaction_highlights ?? [
                    `Active account since ${new Date(selectedCustomer.created_at).toLocaleDateString()}`,
                  ]).map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-slate-800/80 bg-[#0b152a] px-3 py-2"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#081022] p-4">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Customer Preferences
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                  {filteredCustomerPrefs.map((pref, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                      <span>{pref}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Previous Issues + Worked / Failed Resolutions */}
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#081022] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Previous Issues ({customerTickets.length})
                </h3>
                <div className="mt-2.5 space-y-2">
                  {customerTickets.length === 0 ? (
                    <p className="text-xs text-slate-500">No matching tickets.</p>
                  ) : (
                    customerTickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onOpenTicket(t.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b152a] px-3 py-2 text-left text-xs transition hover:border-blue-500/40 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-blue-300">#{t.id}</span>{' '}
                          <span className="font-medium text-slate-100">{t.subject}</span>
                        </div>
                        <StatusBadge status={t.status} />
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Successful Resolutions
                  </p>
                  <div className="mt-2 space-y-2 text-xs">
                    {customerMemories.filter((m) => m.outcome === 'worked').length === 0 ? (
                      <p className="text-slate-400">No worked records matched.</p>
                    ) : (
                      customerMemories
                        .filter((m) => m.outcome === 'worked')
                        .map((m) => (
                          <p
                            key={m.id}
                            className="rounded-lg bg-[#08131d] p-2 text-slate-200"
                          >
                            {m.solution_tried}
                          </p>
                        ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Failed Attempts
                  </p>
                  <div className="mt-2 space-y-2 text-xs">
                    {customerMemories.filter((m) => m.outcome === 'failed').length === 0 ? (
                      <p className="text-slate-400">No failed records matched.</p>
                    ) : (
                      customerMemories
                        .filter((m) => m.outcome === 'failed')
                        .map((m) => (
                          <p
                            key={m.id}
                            className="rounded-lg bg-[#180d17] p-2 text-rose-100"
                          >
                            {m.solution_tried}
                          </p>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: ORGANIZATIONAL MEMORY */}
      {(activeSection === 'all' || activeSection === 'organizational') && (
        <section className="surface-card space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">2. Organizational Memory</h2>
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
                    bank: supportiq-global
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Shared intelligence learned across all customers: recurring problems, proven
                  fixes, and dead ends.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Database className="h-3.5 w-3.5 text-indigo-400" />
              {orgPatterns.length} recurring patterns tracked
            </span>
          </div>

          {/* Common Problems & Recurring Issue Patterns */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {orgPatterns.map((pat) => (
              <div
                key={pat.category}
                className="rounded-xl border border-slate-800 bg-[#081022] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <Repeat className="h-3.5 w-3.5 text-blue-400" />
                    {pat.category}
                  </span>
                  <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
                    {pat.ticket_count} cases
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  Top Proven Solution:{' '}
                  <span className="text-slate-200">{pat.top_resolution}</span>
                </p>
                <div className="mt-3 flex items-center gap-3 text-[11px]">
                  <span className="font-semibold text-emerald-300">
                    {pat.worked_solutions} successful
                  </span>
                  <span className="font-semibold text-rose-300">
                    {pat.failed_attempts} unsuccessful
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Two-column: Previously Successful vs Frequently Unsuccessful */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Previously Successful Solutions
              </h3>
              <div className="mt-3 space-y-2.5">
                {orgMemories
                  .filter((m) => m.outcome === 'worked')
                  .map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-emerald-500/20 bg-[#08131d] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] text-emerald-300">
                        <span className="font-semibold">{m.category}</span>
                        <span>Sample Record</span>
                      </div>
                      <p className="mt-1 font-medium text-white">{m.solution_tried}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{m.summary}</p>
                    </div>
                  ))}
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Frequently Unsuccessful Approaches
              </h3>
              <div className="mt-3 space-y-2.5">
                {orgMemories
                  .filter((m) => m.outcome === 'failed')
                  .map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-rose-500/20 bg-[#180d17] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between text-[10px] text-rose-300">
                        <span className="font-semibold">{m.category}</span>
                        <span>Sample Record</span>
                      </div>
                      <p className="mt-1 font-medium text-white">{m.solution_tried}</p>
                      <p className="mt-0.5 text-[11px] text-slate-300/80">{m.summary}</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: PRODUCT MEMORY */}
      {(activeSection === 'all' || activeSection === 'product') && (
        <section className="surface-card space-y-5 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">3. Product Memory</h2>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                    bank: supportiq-products
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Product-related issues, version-specific behavior, and verified troubleshooting
                  playbooks.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredProductMemories.map((pm) => (
              <div
                key={pm.id}
                className="rounded-xl border border-slate-800 bg-[#081022] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                    <Package className="h-3.5 w-3.5" />
                    {pm.product_name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-[#0b152a] px-2.5 py-0.5 font-mono text-[10px] text-slate-200">
                    <Cpu className="h-3 w-3 text-blue-400" />
                    {pm.affected_versions}
                  </span>
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-white">{pm.problem_title}</h3>

                <div className="mt-2 rounded-lg border border-slate-800/80 bg-[#0b152a] p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-300">
                    Version-Specific Issue Notes
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-300">
                    {pm.version_specific_notes}
                  </p>
                </div>

                <div className="mt-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    <Wrench className="h-3 w-3" />
                    Known Troubleshooting Information
                  </p>
                  <ul className="mt-1.5 space-y-1 text-slate-200">
                    {pm.troubleshooting_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
