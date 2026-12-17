import type { InsightsResponse, Ticket } from '../types/support';

export type DateRangeFilter = '7d' | '30d' | '90d';

export interface AnalyticsTimePoint {
  period: string;
  totalTickets: number;
  resolved: number;
  unresolved: number;
  aiGenerated: number;
  aiAccepted: number;
  recallOps: number;
  retainOps: number;
  reflectOps: number;
}

const BASE_7D: AnalyticsTimePoint[] = [
  { period: 'Mon', totalTickets: 18, resolved: 15, unresolved: 3, aiGenerated: 15, aiAccepted: 13, recallOps: 38, retainOps: 14, reflectOps: 9 },
  { period: 'Tue', totalTickets: 24, resolved: 21, unresolved: 3, aiGenerated: 21, aiAccepted: 19, recallOps: 46, retainOps: 19, reflectOps: 12 },
  { period: 'Wed', totalTickets: 21, resolved: 19, unresolved: 2, aiGenerated: 18, aiAccepted: 16, recallOps: 41, retainOps: 16, reflectOps: 11 },
  { period: 'Thu', totalTickets: 29, resolved: 25, unresolved: 4, aiGenerated: 26, aiAccepted: 23, recallOps: 59, retainOps: 24, reflectOps: 16 },
  { period: 'Fri', totalTickets: 26, resolved: 23, unresolved: 3, aiGenerated: 23, aiAccepted: 21, recallOps: 54, retainOps: 21, reflectOps: 14 },
  { period: 'Sat', totalTickets: 14, resolved: 12, unresolved: 2, aiGenerated: 12, aiAccepted: 11, recallOps: 28, retainOps: 11, reflectOps: 7 },
  { period: 'Sun', totalTickets: 16, resolved: 14, unresolved: 2, aiGenerated: 14, aiAccepted: 13, recallOps: 33, retainOps: 13, reflectOps: 8 },
];

const BASE_30D: AnalyticsTimePoint[] = [
  { period: 'Week 1', totalTickets: 92, resolved: 76, unresolved: 16, aiGenerated: 78, aiAccepted: 69, recallOps: 210, retainOps: 82, reflectOps: 48 },
  { period: 'Week 2', totalTickets: 110, resolved: 93, unresolved: 17, aiGenerated: 95, aiAccepted: 85, recallOps: 248, retainOps: 96, reflectOps: 58 },
  { period: 'Week 3', totalTickets: 126, resolved: 109, unresolved: 17, aiGenerated: 112, aiAccepted: 102, recallOps: 289, retainOps: 114, reflectOps: 69 },
  { period: 'Week 4', totalTickets: 148, resolved: 129, unresolved: 19, aiGenerated: 131, aiAccepted: 120, recallOps: 325, retainOps: 128, reflectOps: 79 },
];

const BASE_90D: AnalyticsTimePoint[] = [
  { period: 'Month 1', totalTickets: 340, resolved: 274, unresolved: 66, aiGenerated: 268, aiAccepted: 229, recallOps: 740, retainOps: 290, reflectOps: 168 },
  { period: 'Month 2', totalTickets: 412, resolved: 348, unresolved: 64, aiGenerated: 356, aiAccepted: 318, recallOps: 910, retainOps: 355, reflectOps: 215 },
  { period: 'Month 3', totalTickets: 476, resolved: 407, unresolved: 69, aiGenerated: 416, aiAccepted: 376, recallOps: 1072, retainOps: 420, reflectOps: 254 },
];

const CATEGORY_SHARE: Record<string, number> = {
  'Authentication & SSO': 0.31,
  'Webhook & API': 0.26,
  'Workspace Sync': 0.20,
  'Billing & Invoices': 0.14,
  Performance: 0.09,
};

export function buildAnalyticsDataset(
  dateRange: DateRangeFilter,
  category: string,
  tickets: Ticket[],
  insights: InsightsResponse,
) {
  const baseSeries =
    dateRange === '7d' ? BASE_7D : dateRange === '30d' ? BASE_30D : BASE_90D;
  const factor = category === 'all' ? 1 : CATEGORY_SHARE[category] ?? 0.2;

  const timeSeries = baseSeries.map((pt) => {
    const total = Math.max(1, Math.round(pt.totalTickets * factor));
    const resolved = Math.min(total, Math.max(1, Math.round(pt.resolved * factor)));
    const unresolved = Math.max(0, total - resolved);
    const aiGenerated = Math.max(1, Math.round(pt.aiGenerated * factor));
    const aiAccepted = Math.min(aiGenerated, Math.max(1, Math.round(pt.aiAccepted * factor)));

    return {
      ...pt,
      totalTickets: total,
      resolved,
      unresolved,
      aiGenerated,
      aiAccepted,
      recallOps: Math.max(2, Math.round(pt.recallOps * factor)),
      retainOps: Math.max(1, Math.round(pt.retainOps * factor)),
      reflectOps: Math.max(1, Math.round(pt.reflectOps * factor)),
    };
  });

  // Category distribution chart data (scaled by dateRange, highlighted by category)
  const rangeMultiplier = dateRange === '7d' ? 1 : dateRange === '30d' ? 3.2 : 9.6;
  const categoryBreakdown = insights.recurring_patterns
    .filter((p) => category === 'all' || p.category === category)
    .map((p) => ({
      category: p.category.replace('Authentication & ', 'Auth & '),
      fullCategory: p.category,
      tickets: Math.round(p.ticket_count * rangeMultiplier),
      worked: Math.round(p.worked_solutions * rangeMultiplier),
      failed: Math.round(p.failed_attempts * rangeMultiplier),
    }));

  // Resolution feedback pie/bar data (merges sample historical counts + live state deltas)
  const sampleWorked = category === 'all'
    ? Math.round(insights.worked_count * (dateRange === '7d' ? 0.3 : dateRange === '30d' ? 1 : 2.8))
    : Math.round(
        (insights.recurring_patterns.find((p) => p.category === category)?.worked_solutions ?? 15) *
          rangeMultiplier,
      );

  const sampleFailed = category === 'all'
    ? Math.round(insights.failed_count * (dateRange === '7d' ? 0.3 : dateRange === '30d' ? 1 : 2.8))
    : Math.round(
        (insights.recurring_patterns.find((p) => p.category === category)?.failed_attempts ?? 5) *
          rangeMultiplier,
      );

  const feedbackChartData = [
    { name: 'Solution Successful', value: sampleWorked, color: '#10b981' },
    { name: 'Solution Unsuccessful', value: sampleFailed, color: '#f43f5e' },
  ];

  // Actual live workspace measurements (strictly separated from sample historical trends)
  const scopedTickets =
    category === 'all' ? tickets : tickets.filter((t) => t.category === category);
  const actualStats = {
    liveTicketsCount: scopedTickets.length,
    liveOpenCount: scopedTickets.filter((t) => t.status === 'open').length,
    liveInProgressCount: scopedTickets.filter((t) => t.status === 'in_progress').length,
    liveResolvedCount: scopedTickets.filter((t) => t.status === 'resolved').length,
    liveRecurringCount: scopedTickets.filter((t) => t.is_recurring).length,
    liveFeedbackCount: scopedTickets.reduce(
      (sum, t) => sum + (t.feedback_history?.length ?? 0),
      0,
    ),
  };

  return {
    timeSeries,
    categoryBreakdown,
    feedbackChartData,
    actualStats,
  };
}
