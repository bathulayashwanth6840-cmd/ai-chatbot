import { useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Calendar,
  CheckCircle2,
  Filter,
  Info,
  Layers,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  type DateRangeFilter,
  buildAnalyticsDataset,
} from '../../data/analyticsData';
import type { InsightsResponse, Ticket } from '../../types/support';
import { KpiCard } from '../ui/KpiCard';

interface AnalyticsPageProps {
  tickets: Ticket[];
  insights: InsightsResponse;
  theme?: 'dark' | 'light';
}

const DATE_RANGES: Array<{ label: string; value: DateRangeFilter }> = [
  { label: 'Last 7 Days', value: '7d' },
  { label: 'Last 30 Days', value: '30d' },
  { label: 'Last 90 Days', value: '90d' },
];

export function AnalyticsPage({ tickets, insights, theme = 'dark' }: AnalyticsPageProps) {
  const isLight = theme === 'light';
  const gridStroke = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)';
  const axisStroke = isLight ? '#475569' : '#94a3b8';
  const catAxisStroke = isLight ? '#334155' : '#cbd5e1';
  const TOOLTIP_STYLE = {
    backgroundColor: isLight ? '#ffffff' : '#0b1427',
    border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(59, 130, 246, 0.35)',
    borderRadius: '12px',
    fontSize: '12px',
    color: isLight ? '#0f172a' : '#f8fafc',
  };
  const [dateRange, setDateRange] = useState<DateRangeFilter>('30d');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = useMemo(
    () => ['all', ...insights.recurring_patterns.map((p) => p.category)],
    [insights.recurring_patterns],
  );

  const { timeSeries, categoryBreakdown, feedbackChartData, actualStats } = useMemo(
    () => buildAnalyticsDataset(dateRange, selectedCategory, tickets, insights),
    [dateRange, selectedCategory, tickets, insights],
  );

  const totalFeedback = feedbackChartData.reduce((sum, item) => sum + item.value, 0);
  const successRate = totalFeedback
    ? Math.round((feedbackChartData[0].value / totalFeedback) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              Support &amp; AI Analytics
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Info className="h-3 w-3" />
              Sample Historical Series + Actual Live Session Counts
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Analyze ticket volume, resolution rates, AI recommendation impact, and Hindsight memory
            activity.
          </p>
        </div>

        {/* Date Filter & Category Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#0d172e] p-1">
            <Calendar className="ml-2 h-3.5 w-3.5 text-blue-400" />
            {DATE_RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setDateRange(r.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  dateRange === r.value
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d172e] px-3 py-1.5">
            <Filter className="h-3.5 w-3.5 text-cyan-400" />
            <select
              aria-label="Filter analytics by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat} className="bg-[#0b1427] text-white">
                  {cat === 'all' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Actual Live Session Measurements Banner */}
      <section className="surface-card rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Actual Live Session Measurements (Current Workspace State)
          </span>
          <span className="text-[11px] text-slate-400">
            Updates dynamically as you create tickets, resolve issues, or submit feedback
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
            <p className="text-[11px] text-slate-400">Active Queue Tickets</p>
            <p className="mt-1 text-xl font-bold text-white">{actualStats.liveTicketsCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
            <p className="text-[11px] text-slate-400">Live Open</p>
            <p className="mt-1 text-xl font-bold text-blue-300">{actualStats.liveOpenCount}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
            <p className="text-[11px] text-slate-400">Live In Progress</p>
            <p className="mt-1 text-xl font-bold text-amber-300">
              {actualStats.liveInProgressCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
            <p className="text-[11px] text-slate-400">Live Resolved</p>
            <p className="mt-1 text-xl font-bold text-emerald-300">
              {actualStats.liveResolvedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#081022] p-3">
            <p className="text-[11px] text-slate-400">Logged Feedback Items</p>
            <p className="mt-1 text-xl font-bold text-cyan-300">
              {actualStats.liveFeedbackCount}
            </p>
          </div>
        </div>
      </section>

      {/* Sample Benchmark KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Sample Tickets in Window"
          value={timeSeries.reduce((s, p) => s + p.totalTickets, 0)}
          subtitle={`${dateRange.toUpperCase()} · Sample benchmark`}
          trend={selectedCategory === 'all' ? 'All Categories' : selectedCategory}
          icon={<Activity className="h-5 w-5" />}
          accentClass="from-blue-500/25 to-blue-600/5 text-blue-400"
        />
        <KpiCard
          title="Sample Resolution Rate"
          value={`${Math.round(
            (timeSeries.reduce((s, p) => s + p.resolved, 0) /
              Math.max(1, timeSeries.reduce((s, p) => s + p.totalTickets, 0))) *
              100,
          )}%`}
          subtitle="Resolved vs total tickets"
          trend="+4.2% trend"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accentClass="from-emerald-500/25 to-emerald-600/5 text-emerald-400"
        />
        <KpiCard
          title="Sample AI Acceptance"
          value={`${Math.round(
            (timeSeries.reduce((s, p) => s + p.aiAccepted, 0) /
              Math.max(1, timeSeries.reduce((s, p) => s + p.aiGenerated, 0))) *
              100,
          )}%`}
          subtitle="Recommendations adopted"
          trend="Groq + Memory"
          icon={<Sparkles className="h-5 w-5" />}
          accentClass="from-indigo-500/25 to-indigo-600/5 text-indigo-300"
        />
        <KpiCard
          title="Sample Memory Operations"
          value={timeSeries.reduce((s, p) => s + p.recallOps + p.retainOps + p.reflectOps, 0)}
          subtitle="Retain + Recall + Reflect"
          trend={`${successRate}% helpful`}
          icon={<Brain className="h-5 w-5" />}
          accentClass="from-cyan-500/25 to-cyan-600/5 text-cyan-300"
        />
      </div>

      {/* 6 Required Analytics Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Chart 1: Total Support Tickets Over Time */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Total Support Tickets Over Time
              </h2>
              <p className="text-xs text-slate-400">Sample volume across selected period</p>
            </div>
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Sample Trend
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries}>
                <defs>
                  <linearGradient id="ticketsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="period" stroke={axisStroke} fontSize={11} />
                <YAxis stroke={axisStroke} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="totalTickets"
                  name="Total Tickets"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  fill="url(#ticketsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 2: Resolved Versus Unresolved Tickets */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Resolved vs Unresolved Tickets
              </h2>
              <p className="text-xs text-slate-400">Closure throughput over time</p>
            </div>
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Sample Trend
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="period" stroke={axisStroke} fontSize={11} />
                <YAxis stroke={axisStroke} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="unresolved" name="Unresolved" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 3: Issue Categories */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">Issue Categories</h2>
                <p className="text-xs text-slate-400">Complaint breakdown by domain</p>
              </div>
            </div>
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Sample Distribution
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis type="number" stroke={axisStroke} fontSize={11} />
                <YAxis
                  dataKey="category"
                  type="category"
                  stroke={catAxisStroke}
                  fontSize={11}
                  width={118}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="tickets" name="Tickets" fill="#6366f1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 4: AI Recommendations */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">AI Recommendations</h2>
                <p className="text-xs text-slate-400">Generated suggestions vs agent accepted</p>
              </div>
            </div>
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Sample Trend
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="period" stroke={axisStroke} fontSize={11} />
                <YAxis stroke={axisStroke} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="aiGenerated"
                  name="Generated"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.22}
                />
                <Area
                  type="monotone"
                  dataKey="aiAccepted"
                  name="Accepted by Agent"
                  stroke="#22d3ee"
                  fill="#22d3ee"
                  fillOpacity={0.25}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 5: Memory Retrieval Activity */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-blue-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">Memory Retrieval Activity</h2>
                <p className="text-xs text-slate-400">
                  Retain, Recall &amp; Reflect operations over time
                </p>
              </div>
            </div>
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              Sample Telemetry
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="period" stroke={axisStroke} fontSize={11} />
                <YAxis stroke={axisStroke} fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="recallOps" name="Recall" stackId="mem" fill="#3b82f6" />
                <Bar dataKey="retainOps" name="Retain" stackId="mem" fill="#10b981" />
                <Bar
                  dataKey="reflectOps"
                  name="Reflect"
                  stackId="mem"
                  fill="#818cf8"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 6: Resolution Feedback */}
        <section className="surface-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ThumbsUp className="h-4 w-4 text-emerald-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">Resolution Feedback</h2>
                <p className="text-xs text-slate-400">
                  Solution successful vs unsuccessful outcomes
                </p>
              </div>
            </div>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              {successRate}% Successful
            </span>
          </div>

          <div className="grid h-64 grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={feedbackChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {feedbackChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>

            <div className="space-y-3 text-xs">
              {feedbackChartData.map((item) => (
                <div
                  key={item.name}
                  className="rounded-xl border border-slate-800 bg-[#081022] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-semibold text-slate-200">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-white">{item.value}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {totalFeedback
                      ? `${Math.round((item.value / totalFeedback) * 100)}% of sample feedback`
                      : '0%'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
