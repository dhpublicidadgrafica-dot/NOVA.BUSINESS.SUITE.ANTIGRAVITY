import React from 'react';
import { DollarSign, Edit, Trash2, Printer, Paperclip } from 'lucide-react';
import { Invoice } from '@/src/types';
import { StatusBadge } from '@/src/components/common/StatusBadge';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';

interface InvoiceTableProps {
  invoices: Invoice[];
  onRegisterPayment: (invoice: Invoice) => void;
  onEdit: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
  onViewPrint?: (invoice: Invoice) => void;
  onViewAttachment?: (invoice: Invoice) => void;
}

export const InvoiceTable: React.FC<InvoiceTableProps> = ({
  invoices,
  onRegisterPayment,
  onEdit,
  onDelete,
  onViewPrint,
  onViewAttachment
}) => {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
            <th className="py-3 px-3.5">N° Factura</th>
            <th className="py-3 px-3.5">Fecha</th>
            <th className="py-3 px-3.5">Vencimiento</th>
            <th className="py-3 px-3.5">Cliente</th>
            <th className="py-3 px-3.5 min-w-[180px]">Proyecto</th>
            <th className="py-3 px-3.5 text-right">Valor Total</th>
            <th className="py-3 px-3.5 text-right">Abonado</th>
            <th className="py-3 px-3.5 text-right">Saldo</th>
            <th className="py-3 px-3.5 text-center">Estado</th>
            <th className="py-3 px-3.5 text-center min-w-[110px]">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {invoices.map((inv) => (
            <tr
              key={inv.id}
              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td className="py-3 px-3.5 whitespace-nowrap font-mono font-bold text-slate-900 dark:text-white">
                <div className="flex items-center gap-1.5">
                  <span>{inv.invoiceNumber}</span>
                  {inv.attachmentUrl && (
                    <button
                      type="button"
                      onClick={() => onViewAttachment?.(inv)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                      title={`Ver documento adjunto: ${inv.attachmentName || 'Comprobante'}`}
                    >
                      <Paperclip className="w-2.5 h-2.5" />
                      <span>{inv.attachmentType === 'application/pdf' ? 'PDF' : 'IMG'}</span>
                    </button>
                  )}
                </div>
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap">
                <DateDisplay date={inv.date} />
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap">
                <DateDisplay date={inv.dueDate} />
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                {inv.clientName || 'N/A'}
              </td>

              <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                <span className="line-clamp-1">{inv.projectName || 'Proyecto'}</span>
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={inv.value} size="sm" />
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={inv.totalPaid} size="sm" variant="positive" />
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay
                  amount={inv.balance}
                  size="sm"
                  variant={inv.balance > 0 ? 'default' : 'neutral'}
                />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <StatusBadge status={inv.status} size="sm" />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <div className="flex items-center justify-center gap-1">
                  {inv.balance > 0 && (
                    <button
                      onClick={() => onRegisterPayment(inv)}
                      className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 rounded-md transition-colors flex items-center gap-1"
                      title="Registrar abono"
                    >
                      <DollarSign className="w-3 h-3" />
                      Abonar
                    </button>
                  )}
                  {onViewPrint && (
                    <button
                      onClick={() => onViewPrint(inv)}
                      className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Ver factura corporativa con logo e imprimir"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {inv.attachmentUrl && onViewAttachment && (
                    <button
                      onClick={() => onViewAttachment(inv)}
                      className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title={`Ver soporte adjunto (${inv.attachmentName || 'Comprobante'})`}
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => onEdit(inv)}
                    className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                    title="Editar factura"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onDelete(inv)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                    title="Eliminar factura"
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
