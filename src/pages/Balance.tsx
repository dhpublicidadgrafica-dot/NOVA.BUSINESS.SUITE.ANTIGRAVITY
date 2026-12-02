import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Scale, Calendar, Download, Printer } from 'lucide-react';
import { Project, Invoice, Payment, Expense, MonthlyExpense } from '@/src/types';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { subscribeToPayments } from '@/src/services/paymentsService';
import { subscribeToExpenses } from '@/src/services/expensesService';
import { subscribeToMonthlyExpenses } from '@/src/services/monthlyExpensesService';
import { DashboardCard } from '@/src/components/common/DashboardCard';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { formatMoney, getMonthName } from '@/src/utils/formatters';
import { exportToCSV, triggerPrint } from '@/src/utils/exportUtils';
import { useTenant } from '@/src/context/TenantContext';

export const Balance: React.FC = () => {
  const navigate = useNavigate();
  const { currentCompany } = useTenant();
  const currentDate = new Date();

  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());

  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [companyMonthlyExpenses, setCompanyMonthlyExpenses] = useState<MonthlyExpense[]>([]);

  useEffect(() => {
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);
    const unsubI = subscribeToInvoices(setInvoices, currentCompany?.id);
    const unsubPay = subscribeToPayments(setPayments, currentCompany?.id);
    const unsubE = subscribeToExpenses(setExpenses, currentCompany?.id);
    const unsubM = subscribeToMonthlyExpenses(setCompanyMonthlyExpenses, currentCompany?.id);

    return () => {
      unsubP();
      unsubI();
      unsubPay();
      unsubE();
      unsubM();
    };
  }, [currentCompany?.id]);

  // Filter entities by chosen Month and Year
  const monthlyProjects = useMemo(() => {
    return projects.filter(p => {
      if (p.status === 'CANCELADO') return false;
      const d = new Date(p.date.includes('T') ? p.date : `${p.date}T12:00:00`);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    });
  }, [projects, selectedMonth, selectedYear]);

  const monthlyPayments = useMemo(() => {
    return payments.filter(pay => {
      const d = new Date(pay.date.includes('T') ? pay.date : `${pay.date}T12:00:00`);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    });
  }, [payments, selectedMonth, selectedYear]);

  const monthlyExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const d = new Date(exp.date.includes('T') ? exp.date : `${exp.date}T12:00:00`);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    });
  }, [expenses, selectedMonth, selectedYear]);

  // Calculations for this month
  const totals = useMemo(() => {
    // Ventas facturadas en el mes
    const ventas = monthlyProjects.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
    // Costos asignados a proyectos del mes
    const costos = monthlyProjects.reduce((acc, p) => acc + (p.totalCosts || 0), 0);
    // Ganancia = Ventas - Costos
    const ganancia = ventas - costos;
    // Dinero efectivamente recibido en el mes
    const recibido = monthlyPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
    // Saldo por cobrar generado este mes
    const porCobrar = monthlyProjects.reduce((acc, p) => acc + (p.balance || 0), 0);
    const totalProyectos = monthlyProjects.length;

    return { ventas, costos, ganancia, recibido, porCobrar, totalProyectos };
  }, [monthlyProjects, monthlyPayments]);

  const targetMonthYear = useMemo(() => {
    return `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  }, [selectedYear, selectedMonth]);

  const filteredCompanyExpenses = useMemo(() => {
    return companyMonthlyExpenses.filter(e => e.monthYear === targetMonthYear);
  }, [companyMonthlyExpenses, targetMonthYear]);

  const totalCompanyExpenses = useMemo(() => {
    return filteredCompanyExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);
  }, [filteredCompanyExpenses]);

  const totalCompanyExpensesPaid = useMemo(() => {
    return filteredCompanyExpenses
      .filter(e => e.status === 'PAGADO')
      .reduce((acc, e) => acc + (e.paidAmount || e.amount || 0), 0);
  }, [filteredCompanyExpenses]);

  const totalCompanyExpensesPending = useMemo(() => {
    return filteredCompanyExpenses
      .filter(e => e.status !== 'PAGADO')
      .reduce((acc, e) => acc + (e.amount || 0), 0);
  }, [filteredCompanyExpenses]);

  const utilidadNetaReal = totals.ganancia - totalCompanyExpenses;
  const margenNetoReal = totals.ventas > 0 ? Math.round((utilidadNetaReal / totals.ventas) * 100) : 0;

  const handleExportCSV = () => {
    const filename = `Balance_${getMonthName(selectedMonth)}_${selectedYear}`;
    const headers = [
      'Fecha',
      'Proyecto',
      'Cliente',
      'Factura',
      'Ventas Facturadas',
      'Costos Directos',
      'Ganancia',
      'Total Pagado',
      'Saldo Pendiente'
    ];

    const rows = monthlyProjects.map(p => {
      const relatedInv = invoices.find(i => i.projectId === p.id);
      return [
        p.date,
        p.name,
        p.clientName || 'N/A',
        relatedInv ? relatedInv.invoiceNumber : 'Sin factura',
        p.invoiceValue,
        p.totalCosts,
        p.profit,
        p.totalPaid,
        p.balance
      ];
    });

    // Add totals row
    rows.push([
      'TOTALES',
      `${totals.totalProyectos} Proyectos`,
      '-',
      '-',
      totals.ventas,
      totals.costos,
      totals.ganancia,
      totals.recibido,
      totals.porCobrar
    ]);

    exportToCSV(filename, headers, rows);
  };

  const years = [currentDate.getFullYear() - 2, currentDate.getFullYear() - 1, currentDate.getFullYear(), currentDate.getFullYear() + 1];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar with Month & Year Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Balance Financiero Mensual
          </h1>
          <p className="text-xs text-slate-500">
            Cuadre de caja, facturación devengada, costos directos y utilidad neta
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month Selector */}
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="text-xs font-semibold bg-transparent text-slate-700 dark:text-slate-200 border-0 focus:outline-hidden cursor-pointer"
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <option key={i} value={i}>
                  {getMonthName(i)}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              className="text-xs font-semibold bg-transparent text-slate-700 dark:text-slate-200 border-0 focus:outline-hidden cursor-pointer"
            >
              {years.map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>

          <button
            onClick={triggerPrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
        </div>
      </div>

      {/* 6 MAIN METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Ventas Facturadas
          </span>
          <span className="text-lg font-bold font-mono text-slate-900 dark:text-white block mt-1">
            {formatMoney(totals.ventas)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wider block">
            Dinero Recibido
          </span>
          <span className="text-lg font-bold font-mono text-teal-600 dark:text-teal-400 block mt-1">
            {formatMoney(totals.recibido)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
            Costos del Mes
          </span>
          <span className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400 block mt-1">
            {formatMoney(totals.costos)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
            Ganancia
          </span>
          <span className={`text-lg font-bold font-mono block mt-1 ${totals.ganancia >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
            {formatMoney(totals.ganancia)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
            Cuentas por Cobrar
          </span>
          <span className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 block mt-1">
            {formatMoney(totals.porCobrar)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Proyectos
          </span>
          <span className="text-lg font-bold font-mono text-slate-900 dark:text-white block mt-1">
            {totals.totalProyectos}
          </span>
        </div>
      </div>

      {/* DETAILED MONTHLY LEDGER TABLE */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Libro de Balance {getMonthName(selectedMonth)} {selectedYear}
        </h2>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-3 px-3.5">Fecha</th>
                <th className="py-3 px-3.5 min-w-[200px]">Proyecto</th>
                <th className="py-3 px-3.5">Cliente</th>
                <th className="py-3 px-3.5">Factura</th>
                <th className="py-3 px-3.5 text-right">Ventas</th>
                <th className="py-3 px-3.5 text-right">Costos</th>
                <th className="py-3 px-3.5 text-right">Ganancia</th>
                <th className="py-3 px-3.5 text-right">Pagado</th>
                <th className="py-3 px-3.5 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {monthlyProjects.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                    Sin registros financieros en {getMonthName(selectedMonth)} de {selectedYear}.
                  </td>
                </tr>
              ) : (
                monthlyProjects.map(p => {
                  const relatedInv = invoices.find(i => i.projectId === p.id);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <DateDisplay date={p.date} />
                      </td>
                      <td className="py-3 px-3.5">
                        <button
                          onClick={() => navigate(`/projects/${p.id}`)}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 line-clamp-1 block text-left"
                        >
                          {p.name}
                        </button>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                        {p.clientName}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">
                        {relatedInv ? relatedInv.invoiceNumber : '-'}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <MoneyDisplay amount={p.invoiceValue} size="sm" />
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <MoneyDisplay amount={p.totalCosts} size="sm" variant="negative" />
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <MoneyDisplay
                          amount={p.profit}
                          size="sm"
                          variant={p.profit >= 0 ? 'positive' : 'negative'}
                        />
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <MoneyDisplay amount={p.totalPaid} size="sm" variant="positive" />
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <MoneyDisplay
                          amount={p.balance}
                          size="sm"
                          variant={p.balance > 0 ? 'default' : 'neutral'}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {/* TOTALS FOOTER ROW */}
            {monthlyProjects.length > 0 && (
              <tfoot className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 font-bold">
                <tr>
                  <td colSpan={4} className="py-3.5 px-3.5 text-slate-900 dark:text-white uppercase tracking-wider text-xs">
                    TOTALES MENSUALES ({totals.totalProyectos} Proyectos)
                  </td>
                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                    <MoneyDisplay amount={totals.ventas} size="sm" />
                  </td>
                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                    <MoneyDisplay amount={totals.costos} size="sm" variant="negative" />
                  </td>
                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                    <MoneyDisplay
                      amount={totals.ganancia}
                      size="sm"
                      variant={totals.ganancia >= 0 ? 'positive' : 'negative'}
                    />
                  </td>
                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                    <MoneyDisplay amount={totals.recibido} size="sm" variant="positive" />
                  </td>
                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                    <MoneyDisplay
                      amount={totals.porCobrar}
                      size="sm"
                      variant={totals.porCobrar > 0 ? 'default' : 'neutral'}
                    />
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* ESTADO DE RESULTADOS EJECUTIVO (P&L DEL NEGOCIO) */}
      <div className="p-5 rounded-2xl bg-linear-to-br from-slate-900 to-slate-900/90 border border-slate-800 shadow-xl space-y-4 text-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
              Estado de Resultados Sintético
            </span>
            <h3 className="text-base font-bold text-white mt-0.5">
              Utilidad Neta Real del Negocio ({getMonthName(selectedMonth)} {selectedYear})
            </h3>
          </div>
          <button
            onClick={() => navigate('/monthly-expenses')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-400 rounded-xl transition-colors cursor-pointer border border-slate-700"
          >
            Ver Gastos Mensuales Detallados →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-3.5 bg-slate-800/40 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">Ventas Facturadas</span>
            <span className="text-base font-bold text-white font-mono">{formatMoney(totals.ventas)}</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Ingresos operacionales</span>
          </div>

          <div className="p-3.5 bg-slate-800/40 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">(-) Costos de Proyectos</span>
            <span className="text-base font-bold text-rose-400 font-mono">-{formatMoney(totals.costos)}</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">Materiales, mano de obra, fletes</span>
          </div>

          <div className="p-3.5 bg-slate-800/40 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">(-) Gastos Fijos de la Empresa</span>
            <span className="text-base font-bold text-amber-400 font-mono">-{formatMoney(totalCompanyExpenses)}</span>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              {filteredCompanyExpenses.length} gastos (Arriendo, nómina, servicios)
            </span>
          </div>

          <div className="p-3.5 bg-cyan-950/20 rounded-xl border border-cyan-500/30">
            <span className="text-xs text-cyan-300 font-semibold block mb-1">(=) Utilidad Neta Real</span>
            <span className={`text-lg font-bold font-mono block ${utilidadNetaReal >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatMoney(utilidadNetaReal)}
            </span>
            <span className="text-[11px] text-cyan-400/80 block mt-0.5">
              Margen neto real: {margenNetoReal}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
