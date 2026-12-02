import React from 'react';
import { Project } from '@/src/types';
import { useProjectStatuses } from '@/src/context/BrandContext';

interface StatusDistributionChartProps {
  projects: Project[];
}

export const StatusDistributionChart: React.FC<StatusDistributionChartProps> = ({ projects }) => {
  const { projectStatuses } = useProjectStatuses();
  const total = projects.length;

  const statusCounts = projectStatuses.map(cfg => {
    const count = projects.filter(p => p.status === cfg.id || (!p.status && cfg.isDefault)).length;
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      status: cfg.id,
      label: cfg.name,
      color: cfg.color || '#3B82F6',
      count,
      percentage
    };
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Distribución por Estado
          </h3>
          <p className="text-xs text-slate-500">
            Pipeline operativo en tiempo real ({total} proyectos)
          </p>
        </div>
      </div>

      {/* Progress segmented bar */}
      <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex mb-5">
        {total === 0 ? (
          <div className="w-full bg-slate-200 dark:bg-slate-700" />
        ) : (
          statusCounts.map(item => (
            item.count > 0 && (
              <div
                key={item.status}
                style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                className="transition-all duration-300"
                title={`${item.label}: ${item.count} (${item.percentage}%)`}
              />
            )
          ))
        )}
      </div>

      {/* Grid of status counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statusCounts.map(item => (
          <div 
            key={item.status}
            className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span 
                style={{ backgroundColor: item.color }}
                className="w-2.5 h-2.5 rounded-full shrink-0" 
              />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                {item.label}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
                {item.count}
              </span>
              <span className="text-[10px] text-slate-400 block font-mono">
                {item.percentage}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
