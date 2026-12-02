import React, { useState, useEffect } from 'react';
import { 
  X, 
  Plus, 
  Trash2, 
  Edit2, 
  Check, 
  Layers, 
  Calendar, 
  DollarSign, 
  Building2,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { MonthlyExpenseTemplate, MonthlyExpenseCategory } from '@/src/types';
import { 
  getExpenseTemplates, 
  subscribeToExpenseTemplates,
  saveExpenseTemplate, 
  deleteExpenseTemplate 
} from '@/src/services/monthlyExpensesService';
import { formatMoney } from '@/src/utils/formatters';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTemplatesUpdated?: () => void;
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

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  onTemplatesUpdated
}) => {
  const [templates, setTemplates] = useState<MonthlyExpenseTemplate[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MonthlyExpenseCategory>('Servicios Públicos');
  const [provider, setProvider] = useState('');
  const [defaultAmount, setDefaultAmount] = useState<number | ''>('');
  const [dueDay, setDueDay] = useState<number>(15);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const loadTemplates = () => {
    setTemplates(getExpenseTemplates());
  };

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    const unsub = subscribeToExpenseTemplates(setTemplates);
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setName('');
    setCategory('Servicios Públicos');
    setProvider('');
    setDefaultAmount('');
    setDueDay(15);
    setNotes('');
    setIsEditing(false);
    setEditingId(null);
    setError('');
  };

  const handleEditClick = (tpl: MonthlyExpenseTemplate) => {
    setName(tpl.name);
    setCategory(tpl.category);
    setProvider(tpl.provider || '');
    setDefaultAmount(tpl.defaultAmount);
    setDueDay(tpl.dueDay);
    setNotes(tpl.notes || '');
    setEditingId(tpl.id);
    setIsEditing(true);
    setError('');
  };

  const handleDelete = (id: string) => {
    deleteExpenseTemplate(id);
    loadTemplates();
    onTemplatesUpdated?.();
  };

  const handleToggleActive = (tpl: MonthlyExpenseTemplate) => {
    saveExpenseTemplate({
      ...tpl,
      active: !tpl.active
    });
    loadTemplates();
    onTemplatesUpdated?.();
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Por favor escribe el nombre de la plantilla.');
      return;
    }
    if (!defaultAmount || Number(defaultAmount) <= 0) {
      setError('El monto por defecto debe ser mayor a cero.');
      return;
    }

    const tpl: MonthlyExpenseTemplate = {
      id: editingId || `tpl-${Date.now()}`,
      name: name.trim(),
      category,
      provider: provider.trim() || undefined,
      defaultAmount: Number(defaultAmount),
      dueDay: Math.min(Math.max(Number(dueDay) || 1, 1), 31),
      notes: notes.trim() || undefined,
      active: true
    };

    saveExpenseTemplate(tpl);
    loadTemplates();
    resetForm();
    onTemplatesUpdated?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">
                Plantillas de Gastos Fijos y Recurrentes
              </h3>
              <p className="text-xs text-slate-400">
                Define los gastos fijos que se repiten cada mes para generarlos con un solo clic
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Add / Edit Form */}
          <form onSubmit={handleSaveForm} className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                {isEditing ? 'Editar Plantilla Recurrente' : 'Nueva Plantilla de Gasto Fijo'}
              </h4>
              {isEditing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancelar Edición
                </button>
              )}
            </div>

            {error && (
              <div className="p-2.5 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-400">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Nombre del Gasto Fijo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Arriendo Local, Internet, Nómina..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Categoría Operativa *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MonthlyExpenseCategory)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-cyan-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Proveedor / Empresa
                </label>
                <input
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="Ej. Claro, Inmobiliaria..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Monto Estimado Mensual ($) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={defaultAmount}
                  onChange={(e) => setDefaultAmount(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Día de Vencimiento Mensual *
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Día</span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-20 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 text-center focus:outline-hidden focus:border-cyan-500"
                  />
                  <span className="text-xs text-slate-400">de cada mes</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isEditing ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {isEditing ? 'Guardar Cambios' : 'Agregar a Plantillas'}
              </button>
            </div>
          </form>

          {/* Templates List */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Plantillas Activas ({templates.length})
              </h4>
              <span className="text-xs text-slate-400">
                Total mensual recurrente: <strong className="text-slate-200">{formatMoney(templates.filter(t => t.active).reduce((acc, t) => acc + t.defaultAmount, 0))}</strong>
              </span>
            </div>

            <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-900/40">
              {templates.map((tpl) => (
                <div 
                  key={tpl.id} 
                  className={`flex items-center justify-between p-3.5 hover:bg-slate-800/30 transition-colors ${!tpl.active ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleToggleActive(tpl)}
                      className="cursor-pointer text-slate-400 hover:text-cyan-400 transition-colors"
                      title={tpl.active ? 'Desactivar de autogeneración' : 'Activar plantilla'}
                    >
                      {tpl.active ? (
                        <ToggleRight className="w-6 h-6 text-cyan-400" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-slate-600" />
                      )}
                    </button>
                    <div>
                      <p className="text-sm font-semibold text-slate-200">{tpl.name}</p>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                        <span className="text-slate-400">{tpl.category}</span>
                        {tpl.provider && <span>• {tpl.provider}</span>}
                        <span>• Vence el día {tpl.dueDay} de cada mes</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-sm text-slate-100">
                      {formatMoney(tpl.defaultAmount)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEditClick(tpl)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Editar plantilla"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(tpl.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Eliminar plantilla"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end p-4 border-t border-slate-800 bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
