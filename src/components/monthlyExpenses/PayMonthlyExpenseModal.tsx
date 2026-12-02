import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, DollarSign, Calendar, CreditCard, FileText } from 'lucide-react';
import { MonthlyExpense } from '@/src/types';
import { formatMoney } from '@/src/utils/formatters';

interface PayMonthlyExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (
    id: string, 
    paymentData: {
      paidDate: string;
      paidAmount: number;
      paymentMethod: string;
      paymentReference?: string;
      notes?: string;
    }
  ) => Promise<void>;
  expense: MonthlyExpense | null;
}

export const PayMonthlyExpenseModal: React.FC<PayMonthlyExpenseModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  expense
}) => {
  const today = new Date().toISOString().split('T')[0];

  const [paidDate, setPaidDate] = useState(today);
  const [paidAmount, setPaidAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState('Transferencia');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (expense) {
      setPaidDate(today);
      setPaidAmount(expense.amount);
      setPaymentMethod('Transferencia');
      setPaymentReference('');
      setNotes('');
      setError('');
    }
  }, [expense, isOpen, today]);

  if (!isOpen || !expense) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paidAmount || Number(paidAmount) <= 0) {
      setError('Por favor indica un monto válido.');
      return;
    }
    if (!paidDate) {
      setError('Por favor selecciona la fecha de pago.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await onConfirm(expense.id, {
        paidDate,
        paidAmount: Number(paidAmount),
        paymentMethod,
        paymentReference: paymentReference.trim() || undefined,
        notes: notes.trim() || undefined
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al procesar el pago.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Registrar Pago de Gasto</h3>
              <p className="text-xs text-slate-400">Asentar comprobante y método de egreso</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400">
              {error}
            </div>
          )}

          {/* Gasto Info Box */}
          <div className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-xl space-y-1">
            <p className="text-xs text-slate-400">Concepto:</p>
            <p className="text-sm font-semibold text-slate-100">{expense.name}</p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-700/40 text-xs">
              <span className="text-slate-400">Categoría: <strong className="text-slate-300 font-medium">{expense.category}</strong></span>
              <span className="text-slate-400">Presupuesto: <strong className="text-cyan-400 font-semibold">{formatMoney(expense.amount)}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Monto pagado */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Monto Pagado ($) <span className="text-emerald-400">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="1000"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-hidden focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Fecha de pago */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Fecha del Pago <span className="text-emerald-400">*</span>
              </label>
              <input
                type="date"
                required
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-hidden focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Método de Pago */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Método de Pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-hidden focus:border-emerald-500 transition-colors"
              >
                <option value="Transferencia">Transferencia Bancaria</option>
                <option value="PSE">PSE / Débito</option>
                <option value="Tarjeta">Tarjeta Corporativa</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Otro">Otro</option>
              </select>
            </div>

            {/* Referencia */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Comprobante / Ref
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="TRF-89410..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-hidden focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Observaciones de Pago
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Descuento aplicado por pronto pago..."
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-hidden focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-950/40 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Guardando...' : 'Confirmar Pago'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
