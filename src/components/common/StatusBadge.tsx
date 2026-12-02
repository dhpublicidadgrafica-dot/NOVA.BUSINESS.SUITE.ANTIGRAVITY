import React from 'react';
import { ProjectStatus, InvoiceStatus } from '@/src/types';
import { useProjectStatuses } from '@/src/context/BrandContext';

interface StatusBadgeProps {
  status: ProjectStatus | InvoiceStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const { getStatusInfo } = useProjectStatuses();
  const isSm = size === 'sm';
  const sizeClasses = isSm ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  // Check if it's a configured custom status
  const customStatus = getStatusInfo(status);
  if (customStatus) {
    const color = customStatus.color || '#3B82F6';
    return (
      <span 
        style={{
          backgroundColor: `${color}18`,
          color: color,
          borderColor: `${color}35`
        }}
        className={`inline-flex items-center gap-1.5 font-medium rounded-md border ${sizeClasses}`}
      >
        <span 
          style={{ backgroundColor: color }}
          className={`w-1.5 h-1.5 rounded-full ${customStatus.category === 'in_progress' ? 'animate-pulse' : ''}`}
        />
        {customStatus.name}
      </span>
    );
  }

  switch (status) {
    // Project Statuses
    case 'DISEÑO':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-purple-50 text-purple-700 border border-purple-200/60 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
          Diseño
        </span>
      );
    case 'PRODUCCIÓN':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
          Producción
        </span>
      );
    case 'INSTALACIÓN':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Instalación
        </span>
      );
    case 'REVISIÓN':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-cyan-50 text-cyan-700 border border-cyan-200/60 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-500"></span>
          Revisión
        </span>
      );
    case 'TERMINADO':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-teal-50 text-teal-700 border border-teal-200/60 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
          Terminado
        </span>
      );
    case 'ENTREGADO':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Entregado
        </span>
      );
    case 'CANCELADO':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-slate-100 text-slate-600 border border-slate-200/60 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700/50 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
          Cancelado
        </span>
      );

    // Invoice Statuses
    case 'PAGADA':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Pagada
        </span>
      );
    case 'ABONO PARCIAL':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
          Abono parcial
        </span>
      );
    case 'PENDIENTE':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Pendiente
        </span>
      );
    case 'VENCIDA':
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40 ${sizeClasses}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
          Vencida
        </span>
      );

    default:
      return (
        <span className={`inline-flex items-center gap-1.5 font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200 ${sizeClasses}`}>
          {status}
        </span>
      );
  }
};
