import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  subtext?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  change,
  isPositive,
  icon: Icon,
  iconColor = 'text-brand-600 dark:text-brand-400',
  iconBg = 'bg-brand-500/10 dark:bg-brand-500/15',
  subtext,
}) => {
  return (
    <div className="bg-white dark:bg-surface-cardDark rounded-2xl p-5 border border-zinc-200/80 dark:border-white/[0.08] shadow-studio dark:shadow-studio-dark transition-all duration-200 hover:border-zinc-300 dark:hover:border-white/[0.14]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-[0.08em]">
          {label}
        </span>
        <div className={`p-2 rounded-xl border border-zinc-200/50 dark:border-white/[0.06] ${iconBg}`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
      </div>
      <div className="mt-4 flex items-baseline gap-2.5 flex-wrap">
        <span className="text-2xl lg:text-[28px] font-semibold tracking-tight text-zinc-950 dark:text-white font-mono tabular-nums">
          {value}
        </span>
        {change && (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums ${
              isPositive
                ? 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-300 dark:bg-emerald-500/15'
                : 'text-rose-700 bg-rose-500/10 dark:text-rose-300 dark:bg-rose-500/15'
            }`}
          >
            {change}
          </span>
        )}
      </div>
      {subtext && (
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{subtext}</p>
      )}
    </div>
  );
};
