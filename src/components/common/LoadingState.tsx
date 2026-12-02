import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  rows?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Cargando datos...',
  rows = 4
}) => {
  return (
    <div className="w-full p-8 flex flex-col items-center justify-center">
      <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        {message}
      </p>
      <div className="w-full max-w-2xl mt-6 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="h-10 w-full bg-slate-100 dark:bg-slate-800/60 rounded-lg animate-pulse"
          />
        ))}
      </div>
    </div>
  );
};
