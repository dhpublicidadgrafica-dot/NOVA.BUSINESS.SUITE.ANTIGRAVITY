import React, { useState, useEffect } from 'react';
import { X, Calendar, DollarSign, Tag, Building2, FileText, CheckCircle2 } from 'lucide-react';
import { MonthlyExpense, MonthlyExpenseCategory, MonthlyExpenseStatus } from '@/src/types';

interface MonthlyExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<MonthlyExpense, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  expenseToEdit?: MonthlyExpense | null;
  defaultMonthYear?: string;
}

const CATEGORIES: MonthlyExpenseCategory[] = [
  'Arriendo / Local',
  'Servicios Públicos',
  'Nómina / Sueldos',
  'Seguridad Social',
  'Software / Licencias',
  'Internet / Telefonía',
  'Honorarios Contables / Legal',
  'Mantenimiento / Equipos',
  'Publicidad / Marketing',
  'Impuestos / Bancarios',
  'Aseo / Cafetería',
  'Otros Operativos'
];

export const MonthlyExpenseModal: React.FC<MonthlyExpenseModalProps> = ({
  isOpen,
  onClose,
  onSave,
  expenseToEdit,
  defaultMonthYear
}) => {
  const currentMonthYear = defaultMonthYear || new Date().toISOString().substring(0, 7);
  const defaultDueDate = `${currentMonthYear}-15`;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<MonthlyExpenseCategory>('Servicios Públicos');
  const [provider, setProvider] = useState('');
  const [monthYear, setMonthYear] = useState(currentMonthYear);
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [amount, setAmount] = useState<number | ''>('');
  const [status, setStatus] = useState<MonthlyExpenseStatus>('PENDIENTE');
  const [isRecurring, setIsRecurring] = useState(true);
  const [notes, setNotes] = useState('');
  
  // Paid details
  const [paidDate, setPaidDate] = useState('');
  const [paidAmount, setPaidAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState('Transferencia');
  const [paymentReference, setPaymentReference] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (expenseToEdit) {
      setName(expenseToEdit.name);
      setCategory(expenseToEdit.category);
      setProvider(expenseToEdit.provider || '');
      setMonthYear(expenseToEdit.monthYear);
      setDueDate(expenseToEdit.dueDate);
      setAmount(expenseToEdit.amount);
      setStatus(expenseToEdit.status);
      setIsRecurring(expenseToEdit.isRecurring);
      setNotes(expenseToEdit.notes || '');
      setPaidDate(expenseToEdit.paidDate || '');
      setPaidAmount(expenseToEdit.paidAmount || expenseToEdit.amount);
      setPaymentMethod(expenseToEdit.paymentMethod || 'Transferencia');
      setPaymentReference(expenseToEdit.paymentReference || '');
    } else {
      setName('');
      setCategory('Servicios Públicos');
      setProvider('');
      setMonthYear(currentMonthYear);
      setDueDate(defaultDueDate);
      setAmount('');
      setStatus('PENDIENTE');
      setIsRecurring(true);
      setNotes('');
      setPaidDate('');
      setPaidAmount('');
      setPaymentMethod('Transferencia');
      setPaymentReference('');
    }
    setError('');
  }, [expenseToEdit, isOpen, currentMonthYear, defaultDueDate]);

  if (!isOpen) return null;

  const handleDueDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDueDate(val);
    if (val && val.length >= 7) {
      setMonthYear(val.substring(0, 7));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Por favor indica el nombre o concepto del gasto.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('El monto del gasto debe ser mayor a cero.');
      return;
    }
    if (!dueDate) {
      setError('Debes especificar la fecha límite de pago.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      const expenseData: Omit<MonthlyExpense, 'id' | 'createdAt' | 'updatedAt'> = {
        name: name.trim(),
        category,
        provider: provider.trim() || undefined,
        monthYear: monthYear || dueDate.substring(0, 7),
        dueDate,
        amount: Number(amount),
        status,
        isRecurring,
        recurringDay: new Date(`${dueDate}T12:00:00`).getDate() || 15,
        notes: notes.trim() || undefined,
        ...(status === 'PAGADO' ? {
          paidDate: paidDate || new Date().toISOString().split('T')[0],
          paidAmount: Number(paidAmount) || Number(amount),
          paymentMethod,
          paymentReference: paymentReference.trim() || undefined
        } : {})
      };

      await onSave(expenseData);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Error al guardar el gasto mensual.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/80">
          <div>
            <h3 className="text-lg font-bold text-slate-100">
              {expenseToEdit ? 'Editar Gasto Mensual' : 'Nuevo Gasto Operativo Mensual'}
            </h3>
            <p className="text-xs text-slate-400">
              Registra los costos fijos y operativos recurrentes de la empresa
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400">
              {error}
            </div>
          )}

          {/* Nombre / Concepto */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Concepto del Gasto <span className="text-cyan-400">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Arriendo Local Sede Central, Internet Fibra, Planilla de Sueldos..."
              className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Categoría */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Categoría Operativa <span className="text-cyan-400">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MonthlyExpenseCategory)}
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Proveedor / Beneficiario */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Proveedor / Empresa
              </label>
              <input
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="Ej. Enel, Claro, Inmobiliaria..."
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Monto */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Monto ($ COP) <span className="text-cyan-400">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full pl-7 pr-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
                />
              </div>
            </div>

            {/* Fecha Límite */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Fecha Vencimiento <span className="text-cyan-400">*</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={handleDueDateChange}
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
              />
            </div>

            {/* Estado */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Estado Actual
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MonthlyExpenseStatus)}
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
              >
                <option value="PENDIENTE">Pendiente</option>
                <option value="PAGADO">Pagado</option>
              </select>
            </div>
          </div>

          {/* Si está marcado como PAGADO, mostrar detalles de pago */}
          {status === 'PAGADO' && (
            <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Información de Pago Realizado
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Fecha de Pago</label>
                  <input
                    type="date"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Método</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                  >
                    <option value="Transferencia">Transferencia Bancaria</option>
                    <option value="PSE">PSE / Débito en Línea</option>
                    <option value="Tarjeta">Tarjeta de Crédito</option>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">No. Comprobante / Ref</label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="TRF-123456"
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Recurrencia */}
          <div className="flex items-center gap-3 p-3 bg-slate-800/40 border border-slate-800 rounded-xl">
            <input
              type="checkbox"
              id="isRecurring"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-cyan-500"
            />
            <label htmlFor="isRecurring" className="text-xs text-slate-300 cursor-pointer">
              <span className="font-semibold text-slate-200">Gasto mensual fijo y recurrente</span>
              <p className="text-[11px] text-slate-400">
                Se podrá auto-generar de forma periódica en los siguientes meses.
              </p>
            </label>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Observaciones / Notas
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles sobre número de contrato, factura o instrucciones de pago..."
              className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700/80 rounded-xl text-slate-100 text-sm focus:outline-hidden focus:border-cyan-500 transition-colors"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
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
              className="px-5 py-2 bg-linear-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-cyan-900/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Guardando...' : expenseToEdit ? 'Actualizar Gasto' : 'Guardar Gasto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
