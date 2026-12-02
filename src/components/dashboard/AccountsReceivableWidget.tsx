import React from 'react';
import { Wallet, CheckCircle, Clock } from 'lucide-react';
import { formatMoney } from '@/src/utils/formatters';

interface AccountsReceivableWidgetProps {
  totalBilled: number;
  totalReceived: number;
  totalPending: number;
}

export const AccountsReceivableWidget: React.FC<AccountsReceivableWidgetProps> = ({
  totalBilled,
  totalReceived,
  totalPending
}) => {
  const collectionRate = totalBilled > 0 ? Math.min(100, Math.round((totalReceived / totalBilled) * 100)) : 0;
  const pendingRate = 100 - collectionRate;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Cuentas por Cobrar (Cartera)
            </h3>
            <p className="text-xs text-slate-500">
              Estado general de recaudo de la empresa
            </p>
          </div>
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
            <Wallet className="w-4 h-4" />
          </div>
        </div>

        {/* Big Key Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Facturado
            </span>
            <span className="text-base font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
              {formatMoney(totalBilled)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Total Recibido</span>
            </div>
            <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-300 block mt-0.5">
              {formatMoney(totalReceived)}
            </span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
              {collectionRate}% recaudado
            </span>
          </div>

          <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5" />
              <span>Total Pendiente</span>
            </div>
            <span className="text-base font-bold font-mono text-amber-700 dark:text-amber-300 block mt-0.5">
              {formatMoney(totalPending)}
            </span>
            <span className="text-[10px] text-amber-600 dark:text-amber-400">
              {pendingRate}% por cobrar
            </span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-xs font-semibold mb-1 text-slate-600 dark:text-slate-400">
          <span>Tasa de Recaudo Efectivo</span>
          <span className="font-mono text-emerald-600 dark:text-emerald-400">{collectionRate}%</span>
        </div>
        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${collectionRate}%` }}
            className="bg-emerald-500 transition-all duration-500"
            title={`Recaudado: ${collectionRate}%`}
          />
          <div
            style={{ width: `${pendingRate}%` }}
            className="bg-amber-400 transition-all duration-500"
            title={`Pendiente: ${pendingRate}%`}
          />
        </div>
      </div>
    </div>
  );
};
