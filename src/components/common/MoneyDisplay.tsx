import React from 'react';
import { formatMoney } from '@/src/utils/formatters';

interface MoneyDisplayProps {
  amount: number | null | undefined;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'default' | 'positive' | 'negative' | 'neutral' | 'accent';
  showZeroAsText?: boolean;
}

export const MoneyDisplay: React.FC<MoneyDisplayProps> = ({
  amount,
  className = '',
  size = 'md',
  variant = 'default',
  showZeroAsText = false
}) => {
  if (showZeroAsText && (amount === 0 || amount === null || amount === undefined)) {
    return <span className={`font-mono tabular-nums text-slate-400 ${className}`}>$ 0</span>;
  }

  const formatted = formatMoney(amount);

  const sizeClasses = {
    sm: 'text-xs font-medium',
    md: 'text-sm font-semibold',
    lg: 'text-base font-bold',
    xl: 'text-xl font-bold tracking-tight',
    '2xl': 'text-2xl lg:text-3xl font-extrabold tracking-tight'
  }[size];

  const variantClasses = {
    default: 'text-slate-900 dark:text-slate-100',
    positive: 'text-emerald-600 dark:text-emerald-400',
    negative: 'text-rose-600 dark:text-rose-400',
    neutral: 'text-slate-500 dark:text-slate-400',
    accent: 'text-blue-600 dark:text-blue-400'
  }[variant];

  return (
    <span className={`font-mono tabular-nums inline-block ${sizeClasses} ${variantClasses} ${className}`}>
      {formatted}
    </span>
  );
};
