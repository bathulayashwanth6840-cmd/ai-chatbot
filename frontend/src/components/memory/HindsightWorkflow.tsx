import { useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Brain,
  MessageSquare,
  Search,
  Sparkles,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    id: 'interaction',
    title: 'Customer Interaction',
    subtitle: 'Ticket or chat arrives',
    icon: MessageSquare,
    accent: 'from-slate-600/30 to-slate-700/10 border-slate-600/40 text-slate-200',
    detail:
      'SupportIQ captures the customer’s complaint, product version, company context, and agent troubleshooting notes.',
    endpoint: 'POST /api/tickets',
  },
  {
    id: 'retain',
    title: 'Hindsight Retain',
    subtitle: 'Store facts & outcomes',
    icon: BookmarkCheck,
    accent: 'from-emerald-500/25 to-emerald-600/5 border-emerald-500/35 text-emerald-300',
    detail:
      'Extracts structured entities, worked resolutions, and failed troubleshooting steps into customer & global memory banks.',
    endpoint: 'client.retain(bank_id, content)',
  },
  {
    id: 'recall',
    title: 'Hindsight Recall',
    subtitle: 'Multi-strategy retrieval',
    icon: Search,
    accent: 'from-blue-500/25 to-blue-600/5 border-blue-500/35 text-blue-300',
    detail:
      'Searches semantic, keyword, entity graph, and temporal history across Customer, Organizational, and Product banks.',
    endpoint: 'client.recall(bank_id, query)',
  },
  {
    id: 'reflect',
    title: 'Hindsight Reflect',
    subtitle: 'Synthesize judgment',
    icon: Brain,
    accent: 'from-indigo-500/25 to-indigo-600/5 border-indigo-500/35 text-indigo-300',
    detail:
      'Evaluates contradictions, prioritizes proven fixes, and flags failed approaches so agents never repeat dead ends.',
    endpoint: 'client.reflect(bank_id, query)',
  },
  {
    id: 'recommendation',
    title: 'Improved AI Recommendation',
    subtitle: 'Grounded Groq reply',
    icon: Sparkles,
    accent: 'from-cyan-500/25 to-blue-500/10 border-cyan-500/40 text-cyan-300',
    detail:
      'Groq combines Hindsight’s recalled evidence and reflection to draft accurate, customer-aware responses in seconds.',
    endpoint: 'POST /api/tickets/{id}/ai-suggest',
  },
];

export function HindsightWorkflow() {
  const [activeStepId, setActiveStepId] = useState<string>('recall');
  const activeStep =
    WORKFLOW_STEPS.find((s) => s.id === activeStepId) ?? WORKFLOW_STEPS[0];

  return (
    <section className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            How Hindsight Powers SupportIQ
          </h2>
          <p className="text-xs text-slate-400">
            Click any stage below to inspect the memory pipeline from complaint to resolution.
          </p>
        </div>
        <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
          Persistent Learning Loop
        </span>
      </div>

      {/* Horizontal Visual Flow */}
      <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center">
        {WORKFLOW_STEPS.map((step, index) => {
          const Icon = step.icon;
          const isActive = step.id === activeStepId;

          return (
            <div key={step.id} className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveStepId(step.id)}
                className={`flex w-full items-center gap-3 rounded-xl border bg-gradient-to-br p-3 text-left transition cursor-pointer ${
                  step.accent
                } ${
                  isActive
                    ? 'ring-2 ring-blue-400/60 shadow-lg shadow-blue-950/50'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#070d19]/70">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{step.title}</p>
                  <p className="truncate text-[11px] text-slate-300/80">{step.subtitle}</p>
                </div>
              </button>

              {index < WORKFLOW_STEPS.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-500 lg:block" />
              )}
            </div>
          );
        })}
      </div>

      {/* Active Stage Detail */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#081022] px-4 py-3 text-xs">
        <p className="text-slate-300">
          <strong className="text-white">{activeStep.title}:</strong> {activeStep.detail}
        </p>
        <code className="rounded-lg border border-slate-700 bg-[#060b16] px-2.5 py-1 font-mono text-[11px] text-cyan-300">
          {activeStep.endpoint}
        </code>
      </div>
    </section>
  );
}
