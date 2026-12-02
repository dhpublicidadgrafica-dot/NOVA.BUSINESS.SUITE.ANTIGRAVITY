import React from 'react';
import { LucideIcon } from 'lucide-react';
import { formatMoney } from '@/src/utils/formatters';

interface DashboardCardProps {
  title: string;
  value: number | string;
  isCurrency?: boolean;
  comparisonText?: string;
  trend?: 'up' | 'down' | 'neutral';
  icon?: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  subtext?: string;
  onClick?: () => void;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  isCurrency = false,
  comparisonText,
  trend,
  icon: Icon,
  iconBg = 'bg-blue-50 dark:bg-blue-950/40',
  iconColor = 'text-blue-600 dark:text-blue-400',
  subtext,
  onClick
}) => {
  const displayValue = isCurrency && typeof value === 'number' ? formatMoney(value) : value;

  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs transition-all duration-150 ${
        onClick ? 'cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {Icon && (
          <div className={`p-2 rounded-lg ${iconBg} ${iconColor}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
          {displayValue}
        </div>
      </div>

      {(comparisonText || subtext) && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
          {comparisonText && (
            <span
              className={`font-medium ${
                trend === 'up'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : trend === 'down'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {comparisonText}
            </span>
          )}
          {subtext && <span className="text-slate-400 dark:text-slate-500">{subtext}</span>}
        </div>
      )}
    </div>
  );
};
