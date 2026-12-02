import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Calendar, 
  Filter, 
  Download, 
  Layers, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  DollarSign, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  PieChart,
  ArrowUpRight
} from 'lucide-react';
import { MonthlyExpense, MonthlyExpenseCategory, MonthlyExpenseStatus } from '@/src/types';
import { 
  subscribeToMonthlyExpenses, 
  createMonthlyExpense, 
  updateMonthlyExpense, 
  deleteMonthlyExpense, 
  markMonthlyExpenseAsPaid,
  generateExpensesFromTemplates 
} from '@/src/services/monthlyExpensesService';
import { MonthlyExpenseTable } from '@/src/components/monthlyExpenses/MonthlyExpenseTable';
import { MonthlyExpenseModal } from '@/src/components/monthlyExpenses/MonthlyExpenseModal';
import { PayMonthlyExpenseModal } from '@/src/components/monthlyExpenses/PayMonthlyExpenseModal';
import { TemplatesModal } from '@/src/components/monthlyExpenses/TemplatesModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { DashboardCard } from '@/src/components/common/DashboardCard';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { formatMoney, formatDate, getMonthName } from '@/src/utils/formatters';
import { exportToCSV } from '@/src/utils/exportUtils';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export const MonthlyExpenses: React.FC = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());

  const monthYearString = useMemo(() => {
    const monthFormatted = String(selectedMonth + 1).padStart(2, '0');
    return `${selectedYear}-${monthFormatted}`;
  }, [selectedMonth, selectedYear]);

  const [allExpenses, setAllExpenses] = useState<MonthlyExpense[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MonthlyExpenseCategory | ''>('');
  const [statusFilter, setStatusFilter] = useState<MonthlyExpenseStatus | 'ALL'>('ALL');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<MonthlyExpense | null>(null);
  const [expenseToPay, setExpenseToPay] = useState<MonthlyExpense | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<MonthlyExpense | null>(null);

  // Subscribe to monthly expenses
  useEffect(() => {
    const unsubscribe = subscribeToMonthlyExpenses(setAllExpenses);
    return () => unsubscribe();
  }, []);

  // Filter expenses strictly for the selected Month and Year
  const currentMonthExpenses = useMemo(() => {
    return allExpenses.filter(e => e.monthYear === monthYearString);
  }, [allExpenses, monthYearString]);

  // Filter by search, category, status
  const filteredExpenses = useMemo(() => {
    return currentMonthExpenses.filter(e => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchName = e.name.toLowerCase().includes(term);
        const matchProv = e.provider && e.provider.toLowerCase().includes(term);
        const matchNotes = e.notes && e.notes.toLowerCase().includes(term);
        if (!matchName && !matchProv && !matchNotes) return false;
      }
      if (categoryFilter && e.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && e.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [currentMonthExpenses, searchTerm, categoryFilter, statusFilter]);

  // Month navigation helpers
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    setSelectedMonth(now.getMonth());
    setSelectedYear(now.getFullYear());
  };

  // Metrics for the selected month
  const metrics = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];

    const totalBudget = currentMonthExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    const paidExpenses = currentMonthExpenses.filter(e => e.status === 'PAGADO');
    const totalPaid = paidExpenses.reduce((acc, e) => acc + (e.paidAmount || e.amount || 0), 0);
    const pendingExpenses = currentMonthExpenses.filter(e => e.status !== 'PAGADO');
    const totalPending = pendingExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);

    const overdueList = currentMonthExpenses.filter(e => e.status === 'VENCIDO' || (e.status === 'PENDIENTE' && e.dueDate && e.dueDate < today));
    const totalOverdue = overdueList.reduce((acc, e) => acc + (e.amount || 0), 0);

    const paidPercentage = totalBudget > 0 ? Math.round((totalPaid / totalBudget) * 100) : 0;

    return {
      totalBudget,
      totalPaid,
      totalPending,
      totalOverdue,
      overdueCount: overdueList.length,
      paidCount: paidExpenses.length,
      totalCount: currentMonthExpenses.length,
      paidPercentage
    };
  }, [currentMonthExpenses]);

  // Category breakdown for charts/progress
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};
    for (const exp of currentMonthExpenses) {
      if (!map[exp.category]) {
        map[exp.category] = { total: 0, count: 0 };
      }
      map[exp.category].total += exp.amount || 0;
      map[exp.category].count += 1;
    }

    return Object.entries(map)
      .map(([category, data]) => ({
        category,
        total: data.total,
        count: data.count,
        percent: metrics.totalBudget > 0 ? Math.round((data.total / metrics.totalBudget) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total);
  }, [currentMonthExpenses, metrics.totalBudget]);

  // Overdue / Urgent Alert list
  const urgentExpenses = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return currentMonthExpenses
      .filter(e => e.status !== 'PAGADO' && e.dueDate && e.dueDate <= today)
      .slice(0, 3);
  }, [currentMonthExpenses]);

  // Handlers
  const handleSaveExpense = async (data: Omit<MonthlyExpense, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (expenseToEdit) {
      await updateMonthlyExpense(expenseToEdit.id, data, user?.displayName || 'Administrador');
      addToast('Gasto mensual actualizado exitosamente.', 'success');
      setExpenseToEdit(null);
    } else {
      await createMonthlyExpense(data, user?.displayName || 'Administrador');
      addToast('Nuevo gasto mensual registrado exitosamente.', 'success');
    }
    setIsAddModalOpen(false);
  };

  const handleConfirmPayment = async (
    id: string, 
    paymentData: {
      paidDate: string;
      paidAmount: number;
      paymentMethod: string;
      paymentReference?: string;
      notes?: string;
    }
  ) => {
    await markMonthlyExpenseAsPaid(id, paymentData, user?.displayName || 'Administrador');
    addToast('¡Pago de gasto registrado y asentado correctamente!', 'success');
    setExpenseToPay(null);
  };

  const handleDeleteExpense = async () => {
    if (!expenseToDelete) return;
    await deleteMonthlyExpense(expenseToDelete.id, user?.displayName || 'Administrador');
    addToast('Gasto mensual eliminado del registro.', 'info');
    setExpenseToDelete(null);
  };

  const handleGenerateFromTemplates = async () => {
    const res = await generateExpensesFromTemplates(monthYearString, user?.displayName || 'Administrador');
    if (res.createdCount > 0) {
      addToast(`Se generaron ${res.createdCount} gastos fijos para ${MONTH_NAMES[selectedMonth]} ${selectedYear}.`, 'success');
    } else if (res.skippedCount > 0) {
      addToast(`Los gastos fijos de este periodo ya habían sido generados previamente (${res.skippedCount} existentes).`, 'info');
    } else {
      addToast('No hay plantillas de gastos fijos activas para generar.', 'warning');
    }
  };

  const handleExportCSV = () => {
    const filename = `Gastos_Mensuales_${monthYearString}`;
    const headers = [
      'Concepto',
      'Categoría',
      'Proveedor',
      'Periodo',
      'Vencimiento',
      'Monto',
      'Estado',
      'Fecha Pago',
      'Monto Pagado',
      'Método Pago',
      'Referencia',
      'Notas'
    ];

    const rows = filteredExpenses.map(e => [
      e.name,
      e.category,
      e.provider || 'N/A',
      e.monthYear,
      e.dueDate,
      e.amount,
      e.status,
      e.paidDate || 'N/A',
      e.paidAmount || 0,
      e.paymentMethod || 'N/A',
      e.paymentReference || 'N/A',
      e.notes || ''
    ]);

    exportToCSV(filename, headers, rows);
    addToast('Listado de gastos descargado en archivo CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-semibold uppercase tracking-wider">
              Control Operativo
            </span>
            <span className="text-xs text-slate-500">•</span>
            <span className="text-xs text-slate-400 font-medium">Costos Fijos Empresariales</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight mt-1">
            Gastos Mensuales de la Empresa
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Administra arriendos, nómina, servicios públicos, licencias y obligaciones fijas recurrentes
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center flex-wrap gap-2.5">
          <button
            onClick={() => setIsTemplatesModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-sm"
            title="Administrar gastos que se repiten mes a mes"
          >
            <Layers className="w-4 h-4 text-purple-400" />
            Plantillas Fijas
          </button>

          <button
            onClick={handleGenerateFromTemplates}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-sm hover:border-purple-500/40"
            title="Auto-generar gastos de este mes desde las plantillas"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            Auto-generar Mes
          </button>

          <button
            onClick={handleExportCSV}
            disabled={filteredExpenses.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-40"
            title="Descargar tabla en formato Excel/CSV"
          >
            <Download className="w-4 h-4 text-cyan-400" />
            Exportar
          </button>

          <button
            onClick={() => {
              setExpenseToEdit(null);
              setIsAddModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-linear-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-cyan-900/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Gasto
          </button>
        </div>
      </div>

      {/* Month / Period Selector Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-slate-900/80 border border-slate-800 rounded-2xl">
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
          <button
            onClick={handlePrevMonth}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer border border-slate-800"
            title="Mes anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-100 focus:outline-hidden focus:border-cyan-500 cursor-pointer"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={idx} value={idx}>{name}</option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-100 focus:outline-hidden focus:border-cyan-500 cursor-pointer"
            >
              {[2024, 2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleNextMonth}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer border border-slate-800"
            title="Mes siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleCurrentMonth}
            className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
          >
            Ir al mes actual
          </button>
          <span className="text-slate-600">•</span>
          <span className="text-xs text-slate-400">
            Total en este periodo: <strong className="text-slate-200">{metrics.totalCount} gastos</strong>
          </span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Presupuesto */}
        <DashboardCard
          title="PRESUPUESTO DEL MES"
          value={formatMoney(metrics.totalBudget)}
          subtext={`${metrics.totalCount} gastos presupuestados`}
          icon={DollarSign}
        />

        {/* Total Pagado */}
        <DashboardCard
          title="TOTAL PAGADO"
          value={formatMoney(metrics.totalPaid)}
          subtext={`${metrics.paidCount} gastos cancelados (${metrics.paidPercentage}%)`}
          icon={CheckCircle2}
        />

        {/* Total Pendiente */}
        <DashboardCard
          title="PENDIENTE POR PAGAR"
          value={formatMoney(metrics.totalPending)}
          subtext={`${metrics.totalCount - metrics.paidCount} gastos pendientes`}
          icon={Clock}
        />

        {/* Total Vencido */}
        <DashboardCard
          title="GASTOS VENCIDOS"
          value={formatMoney(metrics.totalOverdue)}
          subtext={
            metrics.overdueCount > 0 
              ? `${metrics.overdueCount} gastos requieren atención urgente` 
              : 'Al día, sin deudas vencidas'
          }
          icon={AlertTriangle}
        />
      </div>

      {/* Overdue Alert Banner if any */}
      {urgentExpenses.length > 0 && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-red-200">
                Atención: Hay gastos mensuales con fecha límite vencida
              </p>
              <p className="text-xs text-red-300/80">
                {urgentExpenses.map(e => `${e.name} (${formatMoney(e.amount)})`).join(' • ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setStatusFilter('VENCIDO')}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Ver vencidos
            </button>
          </div>
        </div>
      )}

      {/* Category Breakdown & Progress */}
      {categoryBreakdown.length > 0 && (
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
                Distribución de Gastos por Categoría
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryBreakdown.map((item) => (
              <div 
                key={item.category} 
                className="p-3 bg-slate-800/40 border border-slate-700/40 rounded-xl space-y-2 hover:border-slate-600 transition-colors"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200 truncate pr-2">{item.category}</span>
                  <span className="font-bold text-slate-100 shrink-0">{formatMoney(item.total)}</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-linear-to-r from-purple-500 to-cyan-500 h-full rounded-full transition-all duration-500" 
                    style={{ width: `${Math.min(item.percent, 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{item.count} {item.count === 1 ? 'gasto' : 'gastos'}</span>
                  <span>{item.percent}% del presupuesto</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por concepto o proveedor..."
            className="w-full pl-9 pr-3.5 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-500"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center flex-wrap gap-2 w-full md:w-auto justify-end">
          {/* Category filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as MonthlyExpenseCategory | '')}
            className="px-3 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-hidden focus:border-cyan-500 cursor-pointer"
          >
            <option value="">Todas las categorías</option>
            {categoryBreakdown.map((c) => (
              <option key={c.category} value={c.category}>{c.category}</option>
            ))}
          </select>

          {/* Status filter tabs */}
          <div className="flex items-center bg-slate-800 rounded-xl p-1 border border-slate-700">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'ALL' ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setStatusFilter('PENDIENTE')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'PENDIENTE' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Pendientes
            </button>
            <button
              onClick={() => setStatusFilter('PAGADO')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'PAGADO' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Pagados
            </button>
            <button
              onClick={() => setStatusFilter('VENCIDO')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'VENCIDO' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Vencidos
            </button>
          </div>
        </div>
      </div>

      {/* Main Table / Empty State */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {filteredExpenses.length > 0 ? (
          <MonthlyExpenseTable
            expenses={filteredExpenses}
            onPay={(exp) => setExpenseToPay(exp)}
            onEdit={(exp) => {
              setExpenseToEdit(exp);
              setIsAddModalOpen(true);
            }}
            onDelete={(exp) => setExpenseToDelete(exp)}
          />
        ) : (
          <EmptyState
            title="Sin gastos mensuales para este periodo"
            description={
              currentMonthExpenses.length === 0
                ? `Aún no has registrado gastos para ${MONTH_NAMES[selectedMonth]} ${selectedYear}. Puedes generarlos con un clic desde las plantillas fijas o registrar uno nuevo.`
                : 'No se encontraron gastos que coincidan con los filtros de búsqueda aplicados.'
            }
            actionLabel={currentMonthExpenses.length === 0 ? "Auto-generar gastos del mes" : "Limpiar filtros"}
            onAction={
              currentMonthExpenses.length === 0 
                ? handleGenerateFromTemplates 
                : () => {
                    setSearchTerm('');
                    setCategoryFilter('');
                    setStatusFilter('ALL');
                  }
            }
          />
        )}
      </div>

      {/* Modals */}
      <MonthlyExpenseModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setExpenseToEdit(null);
        }}
        onSave={handleSaveExpense}
        expenseToEdit={expenseToEdit}
        defaultMonthYear={monthYearString}
      />

      <PayMonthlyExpenseModal
        isOpen={Boolean(expenseToPay)}
        onClose={() => setExpenseToPay(null)}
        onConfirm={handleConfirmPayment}
        expense={expenseToPay}
      />

      <TemplatesModal
        isOpen={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
        onTemplatesUpdated={() => {
          // Re-trigger if needed
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(expenseToDelete)}
        title="¿Eliminar gasto mensual?"
        message={`¿Estás seguro de que deseas eliminar permanentemente el gasto "${expenseToDelete?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar Gasto"
        cancelLabel="Cancelar"
        isDestructive={true}
        onConfirm={handleDeleteExpense}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
};
