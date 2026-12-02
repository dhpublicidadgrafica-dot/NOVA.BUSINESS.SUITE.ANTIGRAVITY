import React from 'react';
import { formatDate } from '@/src/utils/formatters';

interface DateDisplayProps {
  date: string | Date | null | undefined;
  className?: string;
}

export const DateDisplay: React.FC<DateDisplayProps> = ({ date, className = '' }) => {
  return (
    <span className={`font-mono tabular-nums text-slate-600 dark:text-slate-300 text-xs ${className}`}>
      {formatDate(date)}
    </span>
  );
};
