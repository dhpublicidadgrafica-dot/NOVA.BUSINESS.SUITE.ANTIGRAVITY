import React from 'react';
import { Trash2 } from 'lucide-react';
import { Expense } from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';

interface ExpenseTableProps {
  expenses: Expense[];
  onDelete: (expense: Expense) => void;
}

export const ExpenseTable: React.FC<ExpenseTableProps> = ({ expenses, onDelete }) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
            <th className="py-3 px-3.5">Fecha</th>
            <th className="py-3 px-3.5 min-w-[160px]">Proyecto</th>
            <th className="py-3 px-3.5">Categoría</th>
            <th className="py-3 px-3.5 min-w-[200px]">Descripción</th>
            <th className="py-3 px-3.5">Proveedor</th>
            <th className="py-3 px-3.5">Método Pago</th>
            <th className="py-3 px-3.5 text-right">Valor Costo</th>
            <th className="py-3 px-3.5 text-center min-w-[60px]">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {expenses.map((e) => (
            <tr
              key={e.id}
              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="py-3 px-3.5 whitespace-nowrap">
                <DateDisplay date={e.date} />
              </td>

              <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                <span className="line-clamp-1">{e.projectName || 'Proyecto'}</span>
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap">
                <span className="inline-block px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[11px] font-medium border border-rose-200/60 dark:border-rose-900/40">
                  {e.category}
                </span>
              </td>

              <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                <span className="line-clamp-1">{e.description}</span>
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                {e.provider || 'N/A'}
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap text-slate-500 dark:text-slate-400">
                {e.paymentMethod || 'Efectivo'}
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={e.amount} size="sm" variant="negative" />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <button
                  onClick={() => onDelete(e)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                  title="Eliminar costo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
