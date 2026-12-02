import React from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Edit3, 
  Trash2, 
  DollarSign, 
  Calendar, 
  Building2, 
  Tag,
  Receipt
} from 'lucide-react';
import { MonthlyExpense, MonthlyExpenseStatus, MonthlyExpenseCategory } from '@/src/types';
import { formatMoney, formatDate } from '@/src/utils/formatters';

interface MonthlyExpenseTableProps {
  expenses: MonthlyExpense[];
  onPay: (expense: MonthlyExpense) => void;
  onEdit: (expense: MonthlyExpense) => void;
  onDelete: (expense: MonthlyExpense) => void;
}

export const MonthlyExpenseTable: React.FC<MonthlyExpenseTableProps> = ({
  expenses,
  onPay,
  onEdit,
  onDelete
}) => {
  const today = new Date().toISOString().split('T')[0];

  const getCategoryColor = (cat: MonthlyExpenseCategory) => {
    switch (cat) {
      case 'Arriendo / Local':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case 'Nómina / Sueldos':
      case 'Seguridad Social':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'Servicios Públicos':
      case 'Internet / Telefonía':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'Software / Licencias':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      case 'Honorarios Contables / Legal':
        return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
      case 'Mantenimiento / Equipos':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
      case 'Publicidad / Marketing':
        return 'bg-pink-500/10 text-pink-400 border-pink-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  const getStatusBadge = (status: MonthlyExpenseStatus, dueDate: string) => {
    if (status === 'PAGADO') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Pagado
        </span>
      );
    }

    if (dueDate && dueDate < today) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
          <AlertTriangle className="w-3.5 h-3.5" />
          Vencido
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <Clock className="w-3.5 h-3.5" />
        Pendiente
      </span>
    );
  };

  const getDueDateInfo = (dueDate: string, status: MonthlyExpenseStatus) => {
    if (status === 'PAGADO') {
      return <span className="text-slate-400 text-xs">{formatDate(dueDate)}</span>;
    }

    if (!dueDate) return <span className="text-slate-500 text-xs">Sin fecha</span>;

    const due = new Date(`${dueDate}T12:00:00`);
    const now = new Date();
    now.setHours(12, 0, 0, 0);

    const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return (
        <div className="flex flex-col">
          <span className="text-red-400 font-medium text-xs">{formatDate(dueDate)}</span>
          <span className="text-[10px] text-red-500 font-semibold">
            Vencido hace {Math.abs(diffDays)} {Math.abs(diffDays) === 1 ? 'día' : 'días'}
          </span>
        </div>
      );
    } else if (diffDays === 0) {
      return (
        <div className="flex flex-col">
          <span className="text-amber-400 font-medium text-xs">{formatDate(dueDate)}</span>
          <span className="text-[10px] text-amber-400 font-semibold animate-pulse">¡Vence hoy!</span>
        </div>
      );
    } else if (diffDays <= 3) {
      return (
        <div className="flex flex-col">
          <span className="text-amber-300 font-medium text-xs">{formatDate(dueDate)}</span>
          <span className="text-[10px] text-amber-400">Vence en {diffDays} días</span>
        </div>
      );
    }

    return <span className="text-slate-300 text-xs">{formatDate(dueDate)}</span>;
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-700/60 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/60">
            <th className="py-3.5 px-4 font-semibold">Concepto / Gasto</th>
            <th className="py-3.5 px-4 font-semibold">Categoría</th>
            <th className="py-3.5 px-4 font-semibold">Proveedor / Destino</th>
            <th className="py-3.5 px-4 font-semibold">Vencimiento</th>
            <th className="py-3.5 px-4 font-semibold text-right">Monto</th>
            <th className="py-3.5 px-4 font-semibold text-center">Estado</th>
            <th className="py-3.5 px-4 font-semibold text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/60">
          {expenses.map((expense) => {
            const isPaid = expense.status === 'PAGADO';

            return (
              <tr 
                key={expense.id} 
                className={`transition-colors hover:bg-slate-800/40 ${
                  !isPaid && expense.dueDate && expense.dueDate < today 
                    ? 'bg-red-950/10' 
                    : ''
                }`}
              >
                {/* Concepto */}
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-200">{expense.name}</p>
                      {expense.notes && (
                        <p className="text-xs text-slate-400 line-clamp-1">{expense.notes}</p>
                      )}
                    </div>
                  </div>
                </td>

                {/* Categoría */}
                <td className="py-3.5 px-4">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${getCategoryColor(expense.category)}`}>
                    {expense.category}
                  </span>
                </td>

                {/* Proveedor */}
                <td className="py-3.5 px-4 text-slate-300">
                  {expense.provider ? (
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate max-w-[160px]">{expense.provider}</span>
                    </div>
                  ) : (
                    <span className="text-slate-500 text-xs">Sin especificar</span>
                  )}
                </td>

                {/* Fecha de vencimiento */}
                <td className="py-3.5 px-4">
                  {getDueDateInfo(expense.dueDate, expense.status)}
                </td>

                {/* Monto */}
                <td className="py-3.5 px-4 text-right">
                  <p className="font-semibold text-slate-100">{formatMoney(expense.amount)}</p>
                  {isPaid && expense.paidDate && (
                    <p className="text-[10px] text-emerald-400">
                      Pagado {formatDate(expense.paidDate)}
                    </p>
                  )}
                </td>

                {/* Estado */}
                <td className="py-3.5 px-4 text-center">
                  {getStatusBadge(expense.status, expense.dueDate)}
                </td>

                {/* Acciones */}
                <td className="py-3.5 px-4 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {!isPaid ? (
                      <button
                        onClick={() => onPay(expense)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold transition-colors cursor-pointer"
                        title="Registrar pago"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Pagar
                      </button>
                    ) : (
                      <div className="text-[11px] text-slate-400 px-2 py-1 bg-slate-800/60 rounded border border-slate-700/50">
                        {expense.paymentMethod || 'Pagado'}
                      </div>
                    )}

                    <button
                      onClick={() => onEdit(expense)}
                      className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                      title="Editar gasto"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onDelete(expense)}
                      className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                      title="Eliminar gasto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
