import { useState } from 'react';
import { Activity, Brain, Clock, Repeat } from 'lucide-react';
import {
  MEMORY_ACTIVITY_SERIES,
  RESOLUTION_PERFORMANCE_SERIES,
  TICKET_TREND_SERIES,
} from '../../data/demoData';
import type { RecurringPattern } from '../../types/support';

interface DashboardChartsProps {
  recurringPatterns: RecurringPattern[];
  theme?: 'dark' | 'light';
}

export function DashboardCharts({ recurringPatterns, theme = 'dark' }: DashboardChartsProps) {
  const isLight = theme === 'light';
  const gridStroke = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)';
  const dotStroke = isLight ? '#ffffff' : '#080f1f';
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [hoveredMemDay, setHoveredMemDay] = useState<number | null>(null);

  const maxTrend = Math.max(
    ...TICKET_TREND_SERIES.flatMap((d) => [d.incoming, d.resolved]),
    1,
  );
  const maxPatternCount = Math.max(...recurringPatterns.map((p) => p.ticket_count), 1);
  const maxMemoryTotal = Math.max(
    ...MEMORY_ACTIVITY_SERIES.map((d) => d.recall + d.retain + d.reflect),
    1,
  );

  // Build SVG polyline points for Ticket Trends
  const width = 420;
  const height = 160;
  const padX = 18;
  const padY = 18;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const incomingPts = TICKET_TREND_SERIES.map((d, i) => {
    const x = padX + (i / (TICKET_TREND_SERIES.length - 1)) * usableW;
    const y = height - padY - (d.incoming / maxTrend) * usableH;
    return { x, y, ...d };
  });

  const resolvedPts = TICKET_TREND_SERIES.map((d, i) => {
    const x = padX + (i / (TICKET_TREND_SERIES.length - 1)) * usableW;
    const y = height - padY - (d.resolved / maxTrend) * usableH;
    return { x, y, ...d };
  });

  const toPath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {/* 1. Ticket Trends */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Ticket Trends</h3>
              <p className="text-xs text-slate-400">Incoming vs resolved volume (7 days)</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-400" />
              Incoming
            </span>
            <span className="flex items-center gap-1.5 text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Resolved
            </span>
          </div>
        </div>

        <div className="mt-4">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = height - padY - ratio * usableH;
              return (
                <line
                  key={ratio}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke={gridStroke}
                  strokeDasharray="3 3"
                />
              );
            })}

            <path
              d={toPath(incomingPts)}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d={toPath(resolvedPts)}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {incomingPts.map((pt, idx) => (
              <g
                key={pt.day}
                onMouseEnter={() => setHoveredDay(idx)}
                onMouseLeave={() => setHoveredDay(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredDay === idx ? 5 : 3.5}
                  fill="#3b82f6"
                  stroke={dotStroke}
                  strokeWidth="1.5"
                />
                <circle
                  cx={resolvedPts[idx].x}
                  cy={resolvedPts[idx].y}
                  r={hoveredDay === idx ? 5 : 3.5}
                  fill="#22d3ee"
                  stroke={dotStroke}
                  strokeWidth="1.5"
                />
                <text
                  x={pt.x}
                  y={height - 2}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px]"
                >
                  {pt.day}
                </text>
              </g>
            ))}
          </svg>

          <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
            <span>
              {hoveredDay !== null
                ? `${TICKET_TREND_SERIES[hoveredDay].day}: ${TICKET_TREND_SERIES[hoveredDay].incoming} incoming · ${TICKET_TREND_SERIES[hoveredDay].resolved} resolved`
                : 'Hover any day point to inspect daily volume'}
            </span>
            <span className="font-medium text-emerald-300">90.5% 7-day closure</span>
          </div>
        </div>
      </div>

      {/* 2. Resolution Performance */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Resolution Performance</h3>
              <p className="text-xs text-slate-400">
                Median time to resolve: AI + Hindsight vs manual
              </p>
            </div>
          </div>

          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            5.7x faster
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {RESOLUTION_PERFORMANCE_SERIES.map((week) => (
            <div key={week.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">{week.label}</span>
                <span className="text-slate-400">
                  <strong className="text-cyan-300">{week.aiAssistedMins}m</strong> AI-assisted vs{' '}
                  <span className="text-slate-300">{week.manualMins}m</span> manual
                </span>
              </div>

              <div className="space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
                    style={{ width: `${(week.aiAssistedMins / 60) * 100}%` }}
                  />
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
                  <div
                    className="h-full rounded-full bg-slate-600/80 transition-all duration-300"
                    style={{ width: `${(week.manualMins / 60) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Recurring Customer Issues */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
              <Repeat className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Recurring Customer Issues</h3>
              <p className="text-xs text-slate-400">Top complaint clusters tracked by Hindsight</p>
            </div>
          </div>
          <span className="text-xs text-slate-400">{recurringPatterns.length} clusters</span>
        </div>

        <div className="mt-5 space-y-3.5">
          {recurringPatterns.slice(0, 5).map((pattern) => {
            const pct = Math.max(10, Math.round((pattern.ticket_count / maxPatternCount) * 100));
            return (
              <div key={pattern.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{pattern.category}</span>
                  <span className="text-slate-400">
                    <strong className="text-white">{pattern.ticket_count}</strong> tickets ·{' '}
                    <span className="text-emerald-300">{pattern.worked_solutions} fixes</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. AI Memory Activity */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
              <Brain className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">AI Memory Activity</h3>
              <p className="text-xs text-slate-400">Hindsight Retain, Recall & Reflect operations</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="flex items-center gap-1 text-blue-300">
              <span className="h-2 w-2 rounded-sm bg-blue-500" />
              Recall
            </span>
            <span className="flex items-center gap-1 text-emerald-300">
              <span className="h-2 w-2 rounded-sm bg-emerald-400" />
              Retain
            </span>
            <span className="flex items-center gap-1 text-indigo-300">
              <span className="h-2 w-2 rounded-sm bg-indigo-400" />
              Reflect
            </span>
          </div>
        </div>

        <div className="mt-6 flex h-40 items-end justify-between gap-3 px-2">
          {MEMORY_ACTIVITY_SERIES.map((d, idx) => {
            const total = d.recall + d.retain + d.reflect;
            const recallH = Math.round((d.recall / maxMemoryTotal) * 124);
            const retainH = Math.round((d.retain / maxMemoryTotal) * 124);
            const reflectH = Math.round((d.reflect / maxMemoryTotal) * 124);

            return (
              <div
                key={d.day}
                onMouseEnter={() => setHoveredMemDay(idx)}
                onMouseLeave={() => setHoveredMemDay(null)}
                className="flex flex-1 flex-col items-center gap-2 cursor-pointer"
              >
                <div className="flex w-full max-w-[34px] flex-col justify-end overflow-hidden rounded-lg bg-slate-900/80">
                  <div
                    className="w-full bg-indigo-400 transition-opacity"
                    style={{ height: `${reflectH}px` }}
                    title={`Reflect: ${d.reflect}`}
                  />
                  <div
                    className="w-full bg-emerald-400 transition-opacity"
                    style={{ height: `${retainH}px` }}
                    title={`Retain: ${d.retain}`}
                  />
                  <div
                    className="w-full bg-blue-500 transition-opacity"
                    style={{ height: `${recallH}px` }}
                    title={`Recall: ${d.recall}`}
                  />
                </div>
                <span className="text-[11px] font-medium text-slate-400">
                  {hoveredMemDay === idx ? total : d.day}
                </span>
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-slate-400">
          {hoveredMemDay !== null
            ? `${MEMORY_ACTIVITY_SERIES[hoveredMemDay].day}: ${MEMORY_ACTIVITY_SERIES[hoveredMemDay].recall} recalls · ${MEMORY_ACTIVITY_SERIES[hoveredMemDay].retain} retains · ${MEMORY_ACTIVITY_SERIES[hoveredMemDay].reflect} reflections`
            : 'Hover a daily bar to inspect Hindsight memory operations'}
        </p>
      </div>
    </div>
  );
}
