import React, { useEffect, useState, useMemo } from 'react';
import {
  BarChart3,
  RefreshCw,
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Layers,
  Calendar
} from 'lucide-react';
import { Company, PlanId } from '@/src/types';
import { fetchAllCompanies, SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';
import {
  NovaPlatformPayment,
  NovaPlatformExpense,
  NovaPlatformInvoice,
  fetchPlatformPayments,
  fetchPlatformExpenses,
  fetchPlatformInvoices,
  getPlanPrice,
  getPlanDisplayName
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

type PeriodFilter = 'CURRENT_MONTH' | 'LAST_MONTH' | 'LAST_3_MONTHS' | 'CURRENT_YEAR' | 'ALL';

const MONTH_NAMES_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export const AdminBalanceView: React.FC = () => {
  const { addToast } = useToast();

  const [payments, setPayments] = useState<NovaPlatformPayment[]>([]);
  const [expenses, setExpenses] = useState<NovaPlatformExpense[]>([]);
  const [invoices, setInvoices] = useState<NovaPlatformInvoice[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodFilter>('CURRENT_MONTH');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pays, exps, invs, comps] = await Promise.all([
        fetchPlatformPayments(),
        fetchPlatformExpenses(),
        fetchPlatformInvoices(),
        fetchAllCompanies()
      ]);
      setPayments(pays);
      setExpenses(exps);
      setInvoices(invs);
      setCompanies(comps.filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID));
    } catch (e) {
      console.error(e);
      addToast('Error al calcular el balance financiero de NOVA', 'error');
    } finally {
      setLoading(false);
    }
  };

  const isInPeriod = (dateStr?: string): boolean => {
    if (!dateStr) return false;
    if (period === 'ALL') return true;

    const now = new Date();
    const curMonth = getMonthKey(now);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = getMonthKey(prevDate);
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const curYear = String(now.getFullYear());

    const normalized = dateStr.slice(0, 10);
    if (period === 'CURRENT_MONTH') return normalized.startsWith(curMonth);
    if (period === 'LAST_MONTH') return normalized.startsWith(prevMonth);
    if (period === 'CURRENT_YEAR') return normalized.startsWith(curYear);
    if (period === 'LAST_3_MONTHS') {
      return new Date(normalized).getTime() >= threeMonthsAgo.getTime();
    }
    return true;
  };

  const metrics = useMemo(() => {
    // MRR y ARR a partir de empresas activas (pagas)
    const activePaidCompanies = companies.filter((c) => c.status === 'active');
    const mrr = activePaidCompanies.reduce((sum, c) => sum + getPlanPrice(c.planId, 'monthly'), 0);
    const arr = mrr * 12;

    // Ingresos recibidos aprobados en el período
    const periodPayments = payments.filter((p) => p.paymentStatus === 'approved' && isInPeriod(p.receivedAt));
    const revenue = periodPayments.reduce((s, p) => s + (Number(p.amountPaidCOP) || 0), 0);

    // Facturas pendientes de cobro (cuentas por cobrar)
    const pendingReceivables = invoices
      .filter((i) => i.status === 'pending' || i.status === 'overdue')
      .reduce((s, i) => s + (Number(i.totalCOP) || 0), 0);

    // Gastos del período agrupados
    const periodExpenses = expenses.filter((e) => isInPeriod(e.paidAt));
    const totalExpenses = periodExpenses.reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);

    const infraExpenses = periodExpenses
      .filter((e) => e.expenseCategory === 'cloud_infrastructure' || e.expenseCategory === 'domains_hosting')
      .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);

    const commercialExpenses = periodExpenses
      .filter((e) => e.expenseCategory === 'marketing' || e.expenseCategory === 'payment_gateway_fees')
      .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);

    const opsExpenses = totalExpenses - infraExpenses - commercialExpenses;

    const grossProfit = revenue - infraExpenses;
    const netProfit = revenue - totalExpenses;
    const netMargin = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0;
    const grossMargin = revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0;

    // Distribución de MRR por plan
    const plans: PlanId[] = ['plan-essential', 'plan-business', 'plan-enterprise'];
    const planBreakdown = plans.map((planId) => {
      const count = activePaidCompanies.filter((c) => c.planId === planId).length;
      const planMrr = count * getPlanPrice(planId, 'monthly');
      return {
        planId,
        name: getPlanDisplayName(planId),
        count,
        mrr: planMrr,
        percent: mrr > 0 ? Math.round((planMrr / mrr) * 100) : 0
      };
    });

    // Serie de últimos 6 meses (Ingresos vs Gastos)
    const now = new Date();
    const monthlySeries = Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
      const key = getMonthKey(d);
      const label = `${MONTH_NAMES_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      const inc = payments
        .filter((p) => p.paymentStatus === 'approved' && (p.receivedAt || '').startsWith(key))
        .reduce((s, p) => s + (Number(p.amountPaidCOP) || 0), 0);
      const exp = expenses
        .filter((e) => (e.paidAt || '').startsWith(key))
        .reduce((s, e) => s + (Number(e.amountCOP) || 0), 0);
      return { key, label, income: inc, expense: exp, net: inc - exp };
    });

    const maxBarValue = Math.max(
      1,
      ...monthlySeries.map((m) => Math.max(m.income, m.expense))
    );

    return {
      activePaidCount: activePaidCompanies.length,
      trialingCount: companies.filter((c) => c.status === 'trialing').length,
      mrr,
      arr,
      revenue,
      paymentsCount: periodPayments.length,
      pendingReceivables,
      totalExpenses,
      expensesCount: periodExpenses.length,
      infraExpenses,
      commercialExpenses,
      opsExpenses,
      grossProfit,
      grossMargin,
      netProfit,
      netMargin,
      planBreakdown,
      monthlySeries,
      maxBarValue
    };
  }, [companies, payments, expenses, invoices, period]);

  const handleExportCSV = () => {
    const headers = ['Mes', 'Ingresos Recibidos (COP)', 'Gastos Operativos (COP)', 'Utilidad Neta (COP)'];
    const rows = metrics.monthlySeries.map((m) => [m.label, m.income, m.expense, m.net]);
    exportToCSV(`nova-balance-financiero-${new Date().toISOString().split('T')[0]}`, headers, rows);
    addToast('Balance mensual exportado en CSV', 'success');
  };

  if (loading) {
    return <LoadingState message="Consolidando Estado de Resultados (P&G) y MRR de NOVA..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1CD3FF] mb-1">
            <BarChart3 className="w-3.5 h-3.5" /> Estados Financieros Centrales SaaS
          </span>
          <h1 className="text-2xl font-bold text-white tracking-tight">Balance General y P&G de NOVA</h1>
          <p className="text-sm text-[#8F9BB3] mt-0.5">
            Consolidado real de Ingresos Recurrentes (MRR/ARR), recaudos, gastos operativos y utilidad neta de la plataforma.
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold shadow-lg shadow-[#186FFF]/25 transition-all"
          >
            <Printer className="w-4 h-4" /> Imprimir PDF
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <span className="text-xs font-bold text-[#C5CEE0] flex items-center gap-2 px-1">
          <Calendar className="w-4 h-4 text-[#1CD3FF]" /> Período de Análisis P&G:
        </span>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'CURRENT_MONTH', label: 'Mes Actual' },
              { id: 'LAST_MONTH', label: 'Mes Anterior' },
              { id: 'LAST_3_MONTHS', label: 'Últimos 3 Meses' },
              { id: 'CURRENT_YEAR', label: 'Año Actual' },
              { id: 'ALL', label: 'Histórico Total' }
            ] as { id: PeriodFilter; label: string }[]
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                period === p.id
                  ? 'bg-[#186FFF] text-white'
                  : 'bg-[#07112B] text-[#8F9BB3] hover:text-white border border-[#1E3460]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A1D43] border border-[#186FFF]/35 rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#1CD3FF] uppercase tracking-wider">MRR Activo / ARR</p>
          <p className="text-2xl font-extrabold text-white mt-2">${metrics.mrr.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">
            ARR proyectado: <strong className="text-white">${metrics.arr.toLocaleString('es-CO')}</strong> · {metrics.activePaidCount} paga(s)
          </p>
        </div>

        <div className="bg-[#0A1D43] border border-emerald-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Ingresos Recibidos</p>
          <p className="text-2xl font-extrabold text-white mt-2">${metrics.revenue.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">{metrics.paymentsCount} pago(s) aprobado(s) en el período</p>
        </div>

        <div className="bg-[#0A1D43] border border-rose-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-rose-400 uppercase tracking-wider">Gastos Operativos</p>
          <p className="text-2xl font-extrabold text-white mt-2">${metrics.totalExpenses.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">{metrics.expensesCount} egreso(s) de plataforma</p>
        </div>

        <div
          className={`bg-[#0A1D43] border rounded-2xl p-5 ${
            metrics.netProfit >= 0 ? 'border-emerald-500/35' : 'border-rose-500/35'
          }`}
        >
          <p className="text-xs font-semibold text-[#8F50FF] uppercase tracking-wider">Utilidad Neta Operativa</p>
          <p
            className={`text-2xl font-extrabold mt-2 ${
              metrics.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.netProfit >= 0 ? '' : '-'}${Math.abs(metrics.netProfit).toLocaleString('es-CO')}
          </p>
          <p className="text-xs text-[#8F9BB3] mt-1">
            Margen neto: <strong className="text-white">{metrics.netMargin}%</strong> · Margen bruto: {metrics.grossMargin}%
          </p>
        </div>
      </div>

      {/* Main Grid: P&L Table + Monthly Visual Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Estado de Resultados (P&G) */}
        <div className="lg:col-span-2 bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E3460] pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" /> Estado de Resultados (P&G)
            </h2>
            <span className="text-[11px] font-bold text-[#1CD3FF] uppercase">COP</span>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between items-center py-1.5">
              <span className="text-emerald-300 font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Ingresos por Suscripciones
              </span>
              <span className="font-extrabold text-white">${metrics.revenue.toLocaleString('es-CO')}</span>
            </div>

            <div className="flex justify-between items-center py-1 text-xs text-[#8F9BB3] pl-5">
              <span>(-) Infraestructura Cloud, Hosting y Dominios</span>
              <span className="text-rose-300 font-semibold">-${metrics.infraExpenses.toLocaleString('es-CO')}</span>
            </div>

            <div className="flex justify-between items-center py-2 border-y border-[#1E3460]/70 bg-[#07112B]/60 px-3 rounded-lg">
              <span className="text-xs font-bold text-[#C5CEE0]">= Utilidad Bruta de Software ({metrics.grossMargin}%)</span>
              <span className="font-bold text-[#1CD3FF]">${metrics.grossProfit.toLocaleString('es-CO')}</span>
            </div>

            <div className="flex justify-between items-center py-1 text-xs text-[#8F9BB3] pl-5">
              <span>(-) Marketing y Comisiones de Pasarela</span>
              <span className="text-rose-300 font-semibold">-${metrics.commercialExpenses.toLocaleString('es-CO')}</span>
            </div>

            <div className="flex justify-between items-center py-1 text-xs text-[#8F9BB3] pl-5">
              <span>(-) Desarrollo, Soporte y Otros Gastos</span>
              <span className="text-rose-300 font-semibold">-${metrics.opsExpenses.toLocaleString('es-CO')}</span>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-[#1E3460]">
              <span className="font-extrabold text-white flex items-center gap-1.5">
                {metrics.netProfit >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-400" />
                )}
                Utilidad Neta del Período
              </span>
              <span
                className={`text-lg font-extrabold ${
                  metrics.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {metrics.netProfit >= 0 ? '' : '-'}${Math.abs(metrics.netProfit).toLocaleString('es-CO')}
              </span>
            </div>

            <div className="mt-4 pt-3 border-t border-[#1E3460]/70 flex justify-between items-center text-xs">
              <span className="text-amber-300 font-semibold">Cartera / Facturas por Cobrar</span>
              <span className="font-bold text-amber-300">${metrics.pendingReceivables.toLocaleString('es-CO')}</span>
            </div>
          </div>
        </div>

        {/* Gráfico Comparativo 6 Meses */}
        <div className="lg:col-span-3 bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Evolución Últimos 6 Meses</h2>
              <p className="text-xs text-[#8F9BB3]">Comparativo mensual de recaudos aprobados vs. gastos operativos</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Ingresos
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Gastos
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-52 pt-4 px-2 bg-[#07112B] border border-[#1E3460] rounded-xl pb-3">
            {metrics.monthlySeries.map((m) => {
              const incH = Math.round((m.income / metrics.maxBarValue) * 100);
              const expH = Math.round((m.expense / metrics.maxBarValue) * 100);
              return (
                <div key={m.key} className="flex flex-col items-center h-full justify-end gap-2">
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      title={`Ingresos ${m.label}: $${m.income.toLocaleString('es-CO')}`}
                      className="w-4 sm:w-6 bg-emerald-500/85 hover:bg-emerald-400 rounded-t-md transition-all"
                      style={{ height: `${m.income > 0 ? Math.max(8, incH) : 2}%` }}
                    />
                    <div
                      title={`Gastos ${m.label}: $${m.expense.toLocaleString('es-CO')}`}
                      className="w-4 sm:w-6 bg-rose-500/85 hover:bg-rose-400 rounded-t-md transition-all"
                      style={{ height: `${m.expense > 0 ? Math.max(8, expH) : 2}%` }}
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-bold text-[#C5CEE0]">{m.label}</p>
                    <p
                      className={`text-[10px] font-mono ${
                        m.net >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {m.net === 0 ? '$0' : `${m.net > 0 ? '+' : '-'}$${Math.round(Math.abs(m.net) / 1000)}k`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Distribución MRR por Plan */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#8F50FF]" /> Composición de Ingreso Recurrente (MRR) por Plan
          </h2>
          <span className="text-xs text-[#8F9BB3]">
            Empresas en prueba gratuita (potencial de conversión):{' '}
            <strong className="text-[#1CD3FF]">{metrics.trialingCount}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {metrics.planBreakdown.map((p) => (
            <div key={p.planId} className="bg-[#07112B] border border-[#1E3460] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{p.name}</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#186FFF]/20 text-[#1CD3FF]">
                  {p.count} activa(s)
                </span>
              </div>
              <p className="text-xl font-extrabold text-white">
                ${p.mrr.toLocaleString('es-CO')} <span className="text-xs font-normal text-[#8F9BB3]">/ mes</span>
              </p>
              <div className="w-full h-2 rounded-full bg-[#102654] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#186FFF] to-[#1CD3FF]"
                  style={{ width: `${Math.max(p.count > 0 ? 6 : 0, p.percent)}%` }}
                />
              </div>
              <p className="text-[11px] text-[#8F9BB3]">{p.percent}% del MRR total de la plataforma</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
