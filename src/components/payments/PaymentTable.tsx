import React from 'react';
import { Trash2, Paperclip } from 'lucide-react';
import { Payment } from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';

interface PaymentTableProps {
  payments: Payment[];
  onDelete: (payment: Payment) => void;
  onViewAttachment?: (payment: Payment) => void;
}

export const PaymentTable: React.FC<PaymentTableProps> = ({ 
  payments, 
  onDelete,
  onViewAttachment 
}) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
            <th className="py-3 px-3.5">Fecha</th>
            <th className="py-3 px-3.5 min-w-[180px]">Proyecto</th>
            <th className="py-3 px-3.5">Factura</th>
            <th className="py-3 px-3.5">Cliente</th>
            <th className="py-3 px-3.5">Método</th>
            <th className="py-3 px-3.5">Referencia / Soporte</th>
            <th className="py-3 px-3.5 text-right">Valor Abonado</th>
            <th className="py-3 px-3.5 text-center min-w-[70px]">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {payments.map((p) => (
            <tr
              key={p.id}
              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="py-3 px-3.5 whitespace-nowrap">
                <DateDisplay date={p.date} />
              </td>

              <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white">
                <span className="line-clamp-1">{p.projectName || 'Proyecto'}</span>
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                {p.invoiceNumber || '-'}
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                {p.clientName || 'N/A'}
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap">
                <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                  {p.method}
                </span>
              </td>

              <td className="py-3 px-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>{p.reference || '-'}</span>
                  {p.attachmentUrl && (
                    <button
                      type="button"
                      onClick={() => onViewAttachment?.(p)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer shrink-0"
                      title={`Ver comprobante adjunto: ${p.attachmentName || 'Comprobante'}`}
                    >
                      <Paperclip className="w-2.5 h-2.5" />
                      <span>{p.attachmentType === 'application/pdf' ? 'PDF' : 'IMG'}</span>
                    </button>
                  )}
                </div>
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={p.amount} size="sm" variant="positive" />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <div className="flex items-center justify-center gap-1">
                  {p.attachmentUrl && onViewAttachment && (
                    <button
                      type="button"
                      onClick={() => onViewAttachment(p)}
                      className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                      title={`Ver comprobante adjunto (${p.attachmentName || 'Comprobante'})`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => onDelete(p)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                    title="Eliminar abono"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
