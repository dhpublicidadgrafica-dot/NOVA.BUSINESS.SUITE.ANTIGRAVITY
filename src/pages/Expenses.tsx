import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Search, Coins, Filter } from 'lucide-react';
import { Expense, Project, ExpenseCategory } from '@/src/types';
import { subscribeToExpenses, deleteExpense } from '@/src/services/expensesService';
import { subscribeToProjects } from '@/src/services/projectsService';
import { ExpenseTable } from '@/src/components/expenses/ExpenseTable';
import { ExpenseModal } from '@/src/components/expenses/ExpenseModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { formatMoney } from '@/src/utils/formatters';

export const Expenses: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | ''>('');
  const [projectFilter, setProjectFilter] = useState('');

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  useEffect(() => {
    const unsubExp = subscribeToExpenses(setExpenses, currentCompany?.id);
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);

    return () => {
      unsubExp();
      unsubP();
    };
  }, [currentCompany?.id]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesDesc = e.description.toLowerCase().includes(term);
        const matchesProj = e.projectName && e.projectName.toLowerCase().includes(term);
        const matchesProv = e.provider && e.provider.toLowerCase().includes(term);
        if (!matchesDesc && !matchesProj && !matchesProv) return false;
      }
      if (categoryFilter && e.category !== categoryFilter) {
        return false;
      }
      if (projectFilter && e.projectId !== projectFilter) {
        return false;
      }
      return true;
    });
  }, [expenses, searchTerm, categoryFilter, projectFilter]);

  const totalCostsSum = useMemo(() => {
    return filteredExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
  }, [filteredExpenses]);

  // Breakdown by category
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    filteredExpenses.forEach(e => {
      map[e.category] = (map[e.category] || 0) + (e.amount || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredExpenses]);

  const handleDeleteConfirm = async () => {
    if (!expenseToDelete) return;
    try {
      await deleteExpense(
        expenseToDelete.id, 
        expenseToDelete.projectId, 
        expenseToDelete.amount, 
        expenseToDelete.description, 
        user?.displayName
      );
      addToast('Costo eliminado y utilidad recalculada', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar costo', 'error');
    } finally {
      setExpenseToDelete(null);
    }
  };

  const categories: ExpenseCategory[] = [
    'Materiales',
    'Mano de obra',
    'Transporte',
    'Instalación',
    'Publicidad',
    'Proveedores',
    'Software',
    'Servicios',
    'Administrativos',
    'Otros'
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Control de Costos y Gastos
          </h1>
          <p className="text-xs text-slate-500">
            Seguimiento de compras, mano de obra y egresos directos por proyecto
          </p>
        </div>

        <button
          onClick={() => setIsExpenseModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-lg shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          + REGISTRAR COSTO
        </button>
      </div>

      {/* Top Banner KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Total Egresos Mostrados
          </span>
          <span className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 block mt-0.5">
            {formatMoney(totalCostsSum)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            {filteredExpenses.length} partidas registradas
          </span>
        </div>

        {/* Top 2 highest categories */}
        {categoryBreakdown.slice(0, 2).map(([cat, amt]) => (
          <div key={cat} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Gasto en: {cat}
            </span>
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
              {formatMoney(amt)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {totalCostsSum > 0 ? Math.round((amt / totalCostsSum) * 100) : 0}% del costo total
            </span>
          </div>
        ))}
      </div>

      {/* Search and Filters */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col md:flex-row gap-3 shadow-2xs">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por descripción, proyecto o proveedor..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value as any)}
          className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
        >
          <option value="">Todas las categorías</option>
          {categories.map(c => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={projectFilter}
          onChange={e => setProjectFilter(e.target.value)}
          className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
        >
          <option value="">Todos los proyectos</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Expenses Table */}
      {filteredExpenses.length === 0 ? (
        <EmptyState
          title="No se encontraron costos"
          description={searchTerm || categoryFilter ? "No hay registros con los filtros seleccionados." : "Registra un costo para deducirlo de la ganancia del proyecto."}
          actionLabel="+ REGISTRAR COSTO"
          onAction={() => setIsExpenseModalOpen(true)}
          icon={Coins}
        />
      ) : (
        <ExpenseTable
          expenses={filteredExpenses}
          onDelete={(e) => setExpenseToDelete(e)}
        />
      )}

      {/* Modals */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        projects={projects}
      />

      <ConfirmDialog
        isOpen={!!expenseToDelete}
        title="¿Eliminar costo?"
        message={`¿Estás seguro de que deseas eliminar este costo de ${formatMoney(expenseToDelete?.amount)}? La ganancia del proyecto aumentará automáticamente.`}
        confirmLabel="Sí, eliminar costo"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
};
