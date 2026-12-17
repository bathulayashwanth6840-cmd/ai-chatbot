import { BookmarkCheck, Brain, Info, Search } from 'lucide-react';
import type { HindsightOperation } from '../../types/support';

interface MemoryActivityPanelProps {
  operations: HindsightOperation[];
  totalMemories: number;
}

const OP_STYLES = {
  retain: {
    label: 'Retain',
    badge: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
    icon: BookmarkCheck,
  },
  recall: {
    label: 'Recall',
    badge: 'border-blue-500/30 bg-blue-500/15 text-blue-300',
    icon: Search,
  },
  reflect: {
    label: 'Reflect',
    badge: 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
    icon: Brain,
  },
} as const;

export function MemoryActivityPanel({
  operations,
  totalMemories,
}: MemoryActivityPanelProps) {
  const retainCount = Math.max(totalMemories, 118);
  const recallCount = 299;
  const reflectCount = 77;

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Memory Activity Panel</h2>
          <p className="text-xs text-slate-400">
            Hindsight Retain, Recall, and Reflect operations across SupportIQ banks
          </p>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
          <Info className="h-3 w-3" />
          Sample Operation Telemetry
        </span>
      </div>

      {/* 3 Operation Counters */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-300">Retain Operations</span>
            <BookmarkCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-white">{retainCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Facts, fixes &amp; failed attempts stored
          </p>
        </div>

        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-300">Recall Operations</span>
            <Search className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-white">{recallCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Multi-strategy memory lookups (avg 41ms)
          </p>
        </div>

        <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-300">Reflect Operations</span>
            <Brain className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-white">{reflectCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Cross-ticket reasoning &amp; pattern synthesis
          </p>
        </div>
      </div>

      {/* Recent Operations Log */}
      <div className="mt-4 space-y-2">
        {operations.map((op) => {
          const meta = OP_STYLES[op.operation];
          const Icon = meta.icon;
          return (
            <div
              key={op.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#081022] px-3.5 py-2.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badge}`}
                >
                  <Icon className="h-3 w-3" />
                  {meta.label}
                </span>
                <span className="truncate font-medium text-slate-200">{op.summary}</span>
              </div>

              <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-400">
                <span className="font-mono text-cyan-300">{op.bank_id}</span>
                <span>{op.latency_ms}ms</span>
                <span>{op.timestamp}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
