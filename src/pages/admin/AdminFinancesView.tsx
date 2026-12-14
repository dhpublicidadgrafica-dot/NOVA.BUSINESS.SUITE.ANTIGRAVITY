import React, { useEffect, useState, useMemo } from 'react';
import {
  PieChart,
  Plus,
  Search,
  Download,
  RefreshCw,
  Trash2,
  X,
  Repeat,
  Building,
  DollarSign,
  TrendingDown
} from 'lucide-react';
import { Company } from '@/src/types';
import { fetchAllCompanies, SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';
import {
  NovaPlatformExpense,
  PlatformExpenseCategory,
  EXPENSE_CATEGORY_LABELS,
  fetchPlatformExpenses,
  createPlatformExpense,
  deletePlatformExpense
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

const CATEGORY_COLORS: Record<PlatformExpenseCategory, string> = {
  cloud_infrastructure: 'bg-[#186FFF]',
  domains_hosting: 'bg-[#1CD3FF]',
  payment_gateway_fees: 'bg-amber-400',
  dev_payroll: 'bg-[#8F50FF]',
  marketing: 'bg-pink-500',
  support_ops: 'bg-emerald-400',
  other: 'bg-slate-400'
};

export const AdminFinancesView: React.FC = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [expenses, setExpenses] = useState<NovaPlatformExpense[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Modal Nuevo Gasto
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState<PlatformExpenseCategory>('cloud_infrastructure');
  const [providerName, setProviderName] = useState('');
  const [concept, setConcept] = useState('');
  const [currencyOriginal, setCurrencyOriginal] = useState<'COP' | 'USD'>('COP');
  const [amountCOP, setAmountCOP] = useState<number>(0);
  const [amountUSD, setAmountUSD] = useState<number>(0);
  const [exchangeRateTRM, setExchangeRateTRM] = useState<number>(4200);
  const [paidAt, setPaidAt] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isRecurring, setIsRecurring] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [expList, comps] = await Promise.all([fetchPlatformExpenses(), fetchAllCompanies()]);
      setExpenses(expList);
      setCompanies(comps.filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID));
    } catch (e) {
      console.error(e);
      addToast('Error al cargar los gastos de la plataforma', 'error');
    } finally {
      setLoading(false);
    }
  };

  const computedAmountCOP =
    currencyOriginal === 'USD' ? Math.round((Number(amountUSD) || 0) * (Number(exchangeRateTRM) || 0)) : Number(amountCOP) || 0;

  const stats = useMemo(() => {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const totalAll = expenses.reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);
    const monthTotal = expenses
      .filter((e) => (e.paidAt || '').startsWith(monthPrefix))
      .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);
    const recurringTotal = expenses
      .filter((e) => e.isRecurring)
      .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);

    const activeTenants = companies.filter((c) => c.status === 'active' || c.status === 'trialing').length;
    const costPerTenant = activeTenants > 0 ? Math.round((monthTotal || recurringTotal) / activeTenants) : 0;

    // Agrupación por categoría
    const byCategory = (Object.keys(EXPENSE_CATEGORY_LABELS) as PlatformExpenseCategory[])
      .map((cat) => {
        const total = expenses
          .filter((e) => e.expenseCategory === cat)
          .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);
        return {
          category: cat,
          label: EXPENSE_CATEGORY_LABELS[cat],
          total,
          percent: totalAll > 0 ? Math.round((total / totalAll) * 100) : 0
        };
      })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);

    return {
      totalAll,
      monthTotal,
      recurringTotal,
      activeTenants,
      costPerTenant,
      byCategory
    };
  }, [expenses, companies]);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.expenseCategory !== categoryFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        e.providerName.toLowerCase().includes(q) ||
        e.concept.toLowerCase().includes(q) ||
        EXPENSE_CATEGORY_LABELS[e.expenseCategory].toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, categoryFilter, searchTerm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerName.trim() || !concept.trim() || computedAmountCOP <= 0) {
      addToast('Completa proveedor, concepto y un valor mayor a cero', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await createPlatformExpense({
        expenseCategory: category,
        providerName: providerName.trim(),
        concept: concept.trim(),
        amountCOP: computedAmountCOP,
        currencyOriginal,
        amountOriginal: currencyOriginal === 'USD' ? Number(amountUSD) : computedAmountCOP,
        exchangeRateTRM: currencyOriginal === 'USD' ? Number(exchangeRateTRM) : undefined,
        isRecurring,
        paidAt,
        notes: notes.trim(),
        createdBy: user?.email || 'SuperAdmin'
      });

      addToast('Gasto operativo de plataforma registrado correctamente', 'success');
      setIsModalOpen(false);
      setProviderName('');
      setConcept('');
      setAmountCOP(0);
      setAmountUSD(0);
      setNotes('');
      await loadData();
    } catch (err) {
      console.error(err);
      addToast('Error al registrar el gasto de plataforma', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (exp: NovaPlatformExpense) => {
    if (!window.confirm(`¿Eliminar el gasto "${exp.concept}" de ${exp.providerName}?`)) return;
    try {
      await deletePlatformExpense(exp.id);
      addToast('Gasto eliminado', 'info');
      await loadData();
    } catch {
      addToast('Error al eliminar gasto', 'error');
    }
  };

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      addToast('No hay gastos para exportar', 'warning');
      return;
    }
    const headers = [
      'Fecha',
      'Categoría',
      'Proveedor',
      'Concepto',
      'Moneda Original',
      'Valor Original',
      'TRM',
      'Valor COP',
      'Recurrente',
      'Notas'
    ];
    const rows = filtered.map((e) => [
      e.paidAt,
      EXPENSE_CATEGORY_LABELS[e.expenseCategory],
      e.providerName,
      e.concept,
      e.currencyOriginal,
      e.amountOriginal ?? e.amountCOP,
      e.exchangeRateTRM ?? '',
      e.amountCOP,
      e.isRecurring ? 'Sí' : 'No',
      e.notes || ''
    ]);
    exportToCSV(`nova-gastos-plataforma-${new Date().toISOString().split('T')[0]}`, headers, rows);
    addToast('Gastos exportados en CSV', 'success');
  };

  if (loading) {
    return <LoadingState message="Cargando estructura de gastos propios de NOVA..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8F50FF] mb-1">
            <PieChart className="w-3.5 h-3.5" /> Economía Interna de Plataforma
          </span>
          <h1 className="text-2xl font-bold text-white tracking-tight">Gastos Propios de NOVA</h1>
          <p className="text-sm text-[#8F9BB3] mt-0.5">
            Control de costos de operación SaaS: Hostinger, Firebase/Cloud, dominios, pasarelas, marketing y soporte.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1D43] border border-[#1E3460] text-[#C5CEE0] hover:text-white text-xs font-semibold transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1D43] border border-[#1E3460] text-[#1CD3FF] hover:bg-[#102654] text-xs font-semibold transition-all"
          >
            <Download className="w-3.5 h-3.5" /> Exportar CSV
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold shadow-lg shadow-[#186FFF]/25 transition-all"
          >
            <Plus className="w-4 h-4" /> Registrar Gasto
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A1D43] border border-rose-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-rose-400 uppercase tracking-wider">Gastos del Mes Actual</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.monthTotal.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Ejecución operativa del mes en curso</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#1CD3FF] uppercase tracking-wider">Total Acumulado</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.totalAll.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">{expenses.length} registro(s) históricos</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#8F50FF] uppercase tracking-wider">Costos Fijos / Recurrentes</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.recurringTotal.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Base mensual recurrente marcada</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Costo por Tenant Activo</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.costPerTenant.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Sobre {stats.activeTenants} empresa(s) activa(s) / prueba</p>
        </div>
      </div>

      {/* Breakdown by Category */}
      {stats.byCategory.length > 0 && (
        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-[#1CD3FF]" /> Distribución de Costos por Categoría
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.byCategory.map((item) => (
              <div key={item.category} className="bg-[#07112B] border border-[#1E3460] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white truncate pr-2">{item.label}</span>
                  <span className="font-mono font-bold text-[#1CD3FF]">{item.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#102654] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[item.category]}`}
                    style={{ width: `${Math.max(4, item.percent)}%` }}
                  />
                </div>
                <p className="text-xs font-extrabold text-slate-300">${item.total.toLocaleString('es-CO')} COP</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Search */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              categoryFilter === 'ALL'
                ? 'bg-[#186FFF] text-white'
                : 'bg-[#07112B] text-[#8F9BB3] hover:text-white border border-[#1E3460]'
            }`}
          >
            Todas
          </button>
          {(Object.keys(EXPENSE_CATEGORY_LABELS) as PlatformExpenseCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                categoryFilter === cat
                  ? 'bg-[#186FFF] text-white'
                  : 'bg-[#07112B] text-[#8F9BB3] hover:text-white border border-[#1E3460]'
              }`}
            >
              {EXPENSE_CATEGORY_LABELS[cat].split(' ')[0]}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#8F9BB3] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar proveedor o concepto..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <DollarSign className="w-12 h-12 text-[#8F9BB3] mx-auto mb-3 opacity-60" />
            <h3 className="text-base font-bold text-white">No hay gastos registrados aún</h3>
            <p className="text-xs text-[#8F9BB3] mt-1 mb-4">
              Registra tus costos de Hostinger, Firebase, dominio, publicidad o soporte para calcular tu rentabilidad real en Balance.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Registrar Primer Gasto
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#07112B] border-b border-[#1E3460] text-[11px] uppercase tracking-wider text-[#8F9BB3]">
                  <th className="py-3.5 px-4 font-bold">Fecha</th>
                  <th className="py-3.5 px-4 font-bold">Proveedor / Concepto</th>
                  <th className="py-3.5 px-4 font-bold">Categoría</th>
                  <th className="py-3.5 px-4 font-bold">Tipo</th>
                  <th className="py-3.5 px-4 font-bold text-right">Valor (COP)</th>
                  <th className="py-3.5 px-4 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3460]/70 text-sm">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#102654]/50 transition-colors">
                    <td className="py-3.5 px-4 text-xs text-[#C5CEE0] font-mono">{exp.paidAt}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#07112B] border border-[#1E3460] flex items-center justify-center text-[#1CD3FF] shrink-0">
                          <Building className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-white leading-tight">{exp.providerName}</p>
                          <p className="text-xs text-[#8F9BB3] mt-0.5">{exp.concept}</p>
                          {exp.notes && <p className="text-[11px] text-slate-400 italic mt-0.5">{exp.notes}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#07112B] border border-[#1E3460] text-[#C5CEE0]">
                        <span className={`w-2 h-2 rounded-full ${CATEGORY_COLORS[exp.expenseCategory]}`} />
                        {EXPENSE_CATEGORY_LABELS[exp.expenseCategory]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {exp.isRecurring ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#8F50FF]/15 text-[#c084fc] border border-[#8F50FF]/30">
                          <Repeat className="w-3 h-3" /> Mensual
                        </span>
                      ) : (
                        <span className="text-xs text-[#8F9BB3]">Único</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <p className="font-extrabold text-rose-300">-${exp.amountCOP.toLocaleString('es-CO')}</p>
                      {exp.currencyOriginal === 'USD' && (
                        <p className="text-[10px] text-[#8F9BB3]">
                          US${exp.amountOriginal} × TRM ${exp.exchangeRateTRM?.toLocaleString('es-CO')}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(exp)}
                        title="Eliminar gasto"
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Registrar Gasto */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#07112B] border-b border-[#1E3460] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Registrar Gasto de Plataforma</h2>
                <p className="text-xs text-[#8F9BB3]">Se descuenta automáticamente en el Balance P&G de NOVA.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#8F9BB3] hover:text-white hover:bg-[#102654]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Categoría de Costo *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PlatformExpenseCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                >
                  {(Object.keys(EXPENSE_CATEGORY_LABELS) as PlatformExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Proveedor *</label>
                  <input
                    type="text"
                    required
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    placeholder="Ej. Hostinger, Firebase, Meta Ads"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Fecha de Pago *</label>
                  <input
                    type="date"
                    required
                    value={paidAt}
                    onChange={(e) => setPaidAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Concepto / Detalle *</label>
                <input
                  type="text"
                  required
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder="Ej. Renovación hosting Business + dominio novasuite.com.co"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Moneda</label>
                  <select
                    value={currencyOriginal}
                    onChange={(e) => setCurrencyOriginal(e.target.value as 'COP' | 'USD')}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="COP">COP ($)</option>
                    <option value="USD">USD (US$)</option>
                  </select>
                </div>

                {currencyOriginal === 'COP' ? (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Valor Pagado (COP) *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={amountCOP || ''}
                      onChange={(e) => setAmountCOP(Number(e.target.value))}
                      placeholder="150000"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white font-bold focus:outline-none focus:border-[#186FFF]"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Monto (USD) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0.01}
                        required
                        value={amountUSD || ''}
                        onChange={(e) => setAmountUSD(Number(e.target.value))}
                        placeholder="25"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white font-bold focus:outline-none focus:border-[#186FFF]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">TRM (COP)</label>
                      <input
                        type="number"
                        min={1}
                        value={exchangeRateTRM}
                        onChange={(e) => setExchangeRateTRM(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white font-bold focus:outline-none focus:border-[#186FFF]"
                      />
                    </div>
                  </>
                )}
              </div>

              {currencyOriginal === 'USD' && computedAmountCOP > 0 && (
                <div className="px-3.5 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs text-[#1CD3FF] flex justify-between">
                  <span>Equivalente en pesos colombianos:</span>
                  <strong>${computedAmountCOP.toLocaleString('es-CO')} COP</strong>
                </div>
              )}

              <label className="flex items-center gap-3 p-3 rounded-xl bg-[#07112B] border border-[#1E3460] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 rounded text-[#186FFF]"
                />
                <span className="text-xs text-[#C5CEE0]">
                  <strong className="text-white">Gasto recurrente mensual</strong> (incluir en el cálculo de costos fijos SaaS)
                </span>
              </label>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Notas (Opcional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Referencia de factura o tarjeta utilizada"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs font-bold text-[#C5CEE0] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold shadow-lg disabled:opacity-50"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Gasto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
