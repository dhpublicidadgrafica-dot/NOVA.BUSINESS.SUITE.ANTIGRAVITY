import React, { useState, useMemo } from 'react';
import { Project, Payment, Expense } from '@/src/types';
import { formatMoney, getMonthName } from '@/src/utils/formatters';

interface FinancialChartsProps {
  projects: Project[];
  payments: Payment[];
  expenses: Expense[];
}

type MetricType = 'ventas' | 'ganancias' | 'costos' | 'pagos';

export const FinancialCharts: React.FC<FinancialChartsProps> = ({
  projects,
  payments,
  expenses
}) => {
  const [selectedMetrics, setSelectedMetrics] = useState<Record<MetricType, boolean>>({
    ventas: true,
    ganancias: true,
    costos: false,
    pagos: true
  });

  const toggleMetric = (m: MetricType) => {
    setSelectedMetrics(prev => ({ ...prev, [m]: !prev[m] }));
  };

  // Group by last 6 months
  const monthlyData = useMemo(() => {
    const months: { monthIndex: number; year: number; label: string; ventas: number; ganancias: number; costos: number; pagos: number }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mIdx = d.getMonth();
      const yr = d.getFullYear();
      const label = `${getMonthName(mIdx).substring(0, 3)} ${yr}`;
      months.push({
        monthIndex: mIdx,
        year: yr,
        label,
        ventas: 0,
        ganancias: 0,
        costos: 0,
        pagos: 0
      });
    }

    // Accumulate project sales and profits
    projects.forEach(p => {
      if (p.status === 'CANCELADO') return;
      const d = new Date(p.date.includes('T') ? p.date : `${p.date}T12:00:00`);
      const bucket = months.find(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
      if (bucket) {
        bucket.ventas += p.invoiceValue || 0;
        bucket.ganancias += p.profit || 0;
      }
    });

    // Accumulate actual payments received
    payments.forEach(pay => {
      const d = new Date(pay.date.includes('T') ? pay.date : `${pay.date}T12:00:00`);
      const bucket = months.find(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
      if (bucket) {
        bucket.pagos += pay.amount || 0;
      }
    });

    // Accumulate actual expenses
    expenses.forEach(exp => {
      const d = new Date(exp.date.includes('T') ? exp.date : `${exp.date}T12:00:00`);
      const bucket = months.find(m => m.monthIndex === d.getMonth() && m.year === d.getFullYear());
      if (bucket) {
        bucket.costos += exp.amount || 0;
      }
    });

    return months;
  }, [projects, payments, expenses]);

  // Compute maximum for scale
  const maxVal = useMemo(() => {
    let max = 1000000;
    monthlyData.forEach(m => {
      if (selectedMetrics.ventas && m.ventas > max) max = m.ventas;
      if (selectedMetrics.ganancias && m.ganancias > max) max = m.ganancias;
      if (selectedMetrics.costos && m.costos > max) max = m.costos;
      if (selectedMetrics.pagos && m.pagos > max) max = m.pagos;
    });
    return Math.ceil(max * 1.15);
  }, [monthlyData, selectedMetrics]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
      {/* Chart Title and Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Evolución Financiera (Ventas vs Ganancias)
          </h3>
          <p className="text-xs text-slate-500">
            Comparativo semestral de facturación, utilidad y flujos de caja
          </p>
        </div>

        {/* Metric toggles */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => toggleMetric('ventas')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              selectedMetrics.ventas
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Ventas
          </button>
          <button
            type="button"
            onClick={() => toggleMetric('ganancias')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              selectedMetrics.ganancias
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Ganancias
          </button>
          <button
            type="button"
            onClick={() => toggleMetric('pagos')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              selectedMetrics.pagos
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Dinero Recibido
          </button>
          <button
            type="button"
            onClick={() => toggleMetric('costos')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              selectedMetrics.costos
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Costos
          </button>
        </div>
      </div>

      {/* Responsive Bar / Chart display */}
      <div className="h-64 flex items-end gap-2 sm:gap-6 pt-6 pb-2 border-b border-slate-100 dark:border-slate-800">
        {monthlyData.map((item, idx) => {
          const ventasH = maxVal > 0 ? (item.ventas / maxVal) * 100 : 0;
          const gananciasH = maxVal > 0 ? (Math.max(0, item.ganancias) / maxVal) * 100 : 0;
          const pagosH = maxVal > 0 ? (item.pagos / maxVal) * 100 : 0;
          const costosH = maxVal > 0 ? (item.costos / maxVal) * 100 : 0;

          return (
            <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group relative">
              {/* Tooltip on hover */}
              <div className="absolute -top-12 z-20 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[11px] p-2 rounded-lg shadow-lg whitespace-nowrap">
                <span className="font-bold">{item.label}</span>
                {selectedMetrics.ventas && <div>Ventas: {formatMoney(item.ventas)}</div>}
                {selectedMetrics.ganancias && <div>Ganancia: {formatMoney(item.ganancias)}</div>}
                {selectedMetrics.pagos && <div>Recibido: {formatMoney(item.pagos)}</div>}
                {selectedMetrics.costos && <div>Costos: {formatMoney(item.costos)}</div>}
              </div>

              {/* Bars cluster */}
              <div className="w-full flex items-end justify-center gap-1 h-full px-1">
                {selectedMetrics.ventas && (
                  <div
                    style={{ height: `${Math.max(4, ventasH)}%` }}
                    className="w-full max-w-[14px] bg-blue-500 rounded-t-sm transition-all duration-300 group-hover:bg-blue-600"
                    title={`Ventas: ${formatMoney(item.ventas)}`}
                  />
                )}
                {selectedMetrics.ganancias && (
                  <div
                    style={{ height: `${Math.max(4, gananciasH)}%` }}
                    className="w-full max-w-[14px] bg-emerald-500 rounded-t-sm transition-all duration-300 group-hover:bg-emerald-600"
                    title={`Ganancias: ${formatMoney(item.ganancias)}`}
                  />
                )}
                {selectedMetrics.pagos && (
                  <div
                    style={{ height: `${Math.max(4, pagosH)}%` }}
                    className="w-full max-w-[14px] bg-teal-500 rounded-t-sm transition-all duration-300 group-hover:bg-teal-600"
                    title={`Recibido: ${formatMoney(item.pagos)}`}
                  />
                )}
                {selectedMetrics.costos && (
                  <div
                    style={{ height: `${Math.max(4, costosH)}%` }}
                    className="w-full max-w-[14px] bg-rose-400 rounded-t-sm transition-all duration-300 group-hover:bg-rose-500"
                    title={`Costos: ${formatMoney(item.costos)}`}
                  />
                )}
              </div>

              {/* Month label */}
              <span className="mt-3 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legend & Summary */}
      <div className="mt-4 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-4 pt-2">
        <div className="flex items-center gap-4">
          {selectedMetrics.ventas && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-500 inline-block" />
              Ventas
            </span>
          )}
          {selectedMetrics.ganancias && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" />
              Ganancias
            </span>
          )}
          {selectedMetrics.pagos && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-teal-500 inline-block" />
              Dinero Recibido
            </span>
          )}
          {selectedMetrics.costos && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-rose-400 inline-block" />
              Costos
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Escala máxima: {formatMoney(maxVal)}
        </span>
      </div>
    </div>
  );
};
