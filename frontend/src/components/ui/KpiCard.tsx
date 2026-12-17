import type { ReactNode } from 'react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  trend: string;
  trendPositive?: boolean;
  icon: ReactNode;
  accentClass?: string;
}

export function KpiCard({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon,
  accentClass = 'from-blue-500/20 to-indigo-500/5 text-blue-400',
}: KpiCardProps) {
  return (
    <div className="surface-card surface-card-hover rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${accentClass}`}
        >
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">{subtitle}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            trendPositive
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-amber-500/15 text-amber-300'
          }`}
        >
          {trend}
        </span>
      </div>
    </div>
  );
}
