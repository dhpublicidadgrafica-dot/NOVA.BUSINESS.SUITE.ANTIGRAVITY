import React, { useState, useMemo, useEffect } from 'react';
import { 
  BarChart3, 
  Download, 
  Printer, 
  Filter, 
  TrendingUp, 
  Users, 
  FolderKanban, 
  Wallet, 
  Coins, 
  Receipt 
} from 'lucide-react';
import { Project, Client, Invoice, Payment, Expense, ProjectStatus, ExpenseCategory } from '@/src/types';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToClients } from '@/src/services/clientsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { subscribeToPayments } from '@/src/services/paymentsService';
import { subscribeToExpenses } from '@/src/services/expensesService';
import { formatMoney, formatDate, getMonthName } from '@/src/utils/formatters';
import { calculateAverageTicket, calculateTotalMargin } from '@/src/utils/calculations';
import { exportToCSV, triggerPrint } from '@/src/utils/exportUtils';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { StatusBadge } from '@/src/components/common/StatusBadge';
import { useProjectStatuses } from '@/src/context/BrandContext';

type ReportType = 
  | 'mensual'
  | 'trimestral'
  | 'anual'
  | 'clientes'
  | 'proyectos'
  | 'cartera'
  | 'ganancias'
  | 'costos';

export const Reports: React.FC = () => {
  const { projectStatuses, isCanceledStatus, isCompletedStatus } = useProjectStatuses();
  const [reportType, setReportType] = useState<ReportType>('proyectos');
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<ProjectStatus | ''>('');
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  useEffect(() => {
    const unsubP = subscribeToProjects(setProjects);
    const unsubC = subscribeToClients(setClients);
    const unsubI = subscribeToInvoices(setInvoices);
    const unsubPay = subscribeToPayments(setPayments);
    const unsubE = subscribeToExpenses(setExpenses);

    return () => {
      unsubP();
      unsubC();
      unsubI();
      unsubPay();
      unsubE();
    };
  }, []);

  // Filtered dataset
  const filteredProjects = useMemo(() => {
    return projects.filter(p => {
      if (selectedClient && p.clientId !== selectedClient) return false;
      if (selectedStatus && p.status !== selectedStatus) return false;
      if (startDate && p.date < startDate) return false;
      if (endDate && p.date > endDate) return false;
      return true;
    });
  }, [projects, selectedClient, selectedStatus, startDate, endDate]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      if (selectedCategory && e.category !== selectedCategory) return false;
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      return true;
    });
  }, [expenses, selectedCategory, startDate, endDate]);

  // Comprehensive Financial Indicators (Section 16)
  const financialIndicators = useMemo(() => {
    const validProjects = filteredProjects.filter(p => !isCanceledStatus(p.status));
    const totalSales = validProjects.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
    const totalCosts = validProjects.reduce((acc, p) => acc + (p.totalCosts || 0), 0);
    const totalProfit = totalSales - totalCosts;
    const totalPaid = validProjects.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
    const totalBalance = validProjects.reduce((acc, p) => acc + (p.balance || 0), 0);

    const averageTicket = calculateAverageTicket(totalSales, validProjects.length);
    const averageMargin = calculateTotalMargin(totalProfit, totalSales);

    const totalProjectsCount = filteredProjects.length;
    const cancelledCount = filteredProjects.filter(p => isCanceledStatus(p.status)).length;
    const completedCount = filteredProjects.filter(p => isCompletedStatus(p.status)).length;
    const totalClientsCount = clients.length;

    return {
      totalSales,
      totalCosts,
      totalProfit,
      totalPaid,
      totalBalance,
      averageTicket,
      averageMargin,
      totalProjectsCount,
      cancelledCount,
      completedCount,
      totalClientsCount
    };
  }, [filteredProjects, clients]);

  const handleExport = () => {
    const filename = `Reporte_${reportType}_${new Date().toISOString().split('T')[0]}`;
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (reportType === 'proyectos' || reportType === 'ganancias') {
      headers = ['ID', 'Fecha', 'Proyecto', 'Cliente', 'Valor Factura', 'Costos', 'Ganancia', 'Margen %', 'Abonado', 'Saldo', 'Estado'];
      rows = filteredProjects.map(p => [
        p.id,
        p.date,
        p.name,
        p.clientName || 'N/A',
        p.invoiceValue,
        p.totalCosts,
        p.profit,
        `${p.profitMargin}%`,
        p.totalPaid,
        p.balance,
        p.status
      ]);
    } else if (reportType === 'clientes') {
      headers = ['Cliente', 'NIT', 'Contacto', 'Teléfono', 'Email', 'Total Facturado', 'Total Pagado', 'Saldo'];
      rows = clients.map(c => {
        const cProjs = projects.filter(p => p.clientId === c.id);
        const billed = cProjs.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
        const paid = cProjs.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
        const bal = cProjs.reduce((acc, p) => acc + (p.balance || 0), 0);
        return [c.name, c.identification || 'N/A', c.contactName || 'N/A', c.phone || 'N/A', c.email || 'N/A', billed, paid, bal];
      });
    } else if (reportType === 'cartera') {
      headers = ['N° Factura', 'Fecha', 'Vencimiento', 'Cliente', 'Proyecto', 'Valor', 'Abonado', 'Saldo', 'Estado'];
      rows = invoices.map(i => [
        i.invoiceNumber,
        i.date,
        i.dueDate,
        i.clientName || 'N/A',
        i.projectName || 'N/A',
        i.value,
        i.totalPaid,
        i.balance,
        i.status
      ]);
    } else if (reportType === 'costos') {
      headers = ['Fecha', 'Proyecto', 'Categoría', 'Descripción', 'Proveedor', 'Método', 'Valor'];
      rows = filteredExpenses.map(e => [
        e.date,
        e.projectName || 'N/A',
        e.category,
        e.description,
        e.provider || 'N/A',
        e.paymentMethod || 'N/A',
        e.amount
      ]);
    } else {
      // General ledger
      headers = ['Fecha', 'Proyecto', 'Cliente', 'Valor', 'Costos', 'Ganancia', 'Saldo'];
      rows = filteredProjects.map(p => [
        p.date,
        p.name,
        p.clientName || 'N/A',
        p.invoiceValue,
        p.totalCosts,
        p.profit,
        p.balance
      ]);
    }

    exportToCSV(filename, headers, rows);
  };

  const reportButtons: { id: ReportType; label: string }[] = [
    { id: 'proyectos', label: 'Proyectos' },
    { id: 'ganancias', label: 'Ganancias' },
    { id: 'cartera', label: 'Cartera' },
    { id: 'clientes', label: 'Clientes' },
    { id: 'costos', label: 'Costos y Gastos' },
    { id: 'mensual', label: 'Mensual' },
    { id: 'trimestral', label: 'Trimestral' },
    { id: 'anual', label: 'Anual' }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Centro de Reportes y Resultados Financieros
          </h1>
          <p className="text-xs text-slate-500">
            Generación de informes corporativos, balances ejecutivos y exportación contable
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar CSV
          </button>

          <button
            onClick={triggerPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Report Types Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl overflow-x-auto">
        {reportButtons.map(btn => (
          <button
            key={btn.id}
            onClick={() => setReportType(btn.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              reportType === btn.id
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Reporte de {btn.label}
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 shadow-2xs text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Cliente
          </label>
          <select
            value={selectedClient}
            onChange={e => setSelectedClient(e.target.value)}
            className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          >
            <option value="">Todos los clientes</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Estado del proyecto
          </label>
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value as any)}
            className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          >
            <option value="">Todos los estados</option>
            {projectStatuses.map(st => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Categoría costo
          </label>
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value as any)}
            className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          >
            <option value="">Todas las categorías</option>
            <option value="Materiales">Materiales</option>
            <option value="Mano de obra">Mano de obra</option>
            <option value="Transporte">Transporte</option>
            <option value="Instalación">Instalación</option>
            <option value="Publicidad">Publicidad</option>
            <option value="Software">Software</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Desde fecha
          </label>
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
            Hasta fecha
          </label>
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* FINANCIAL INDICATORS GRID (Section 16) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Ventas Totales
          </span>
          <span className="text-base font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
            {formatMoney(financialIndicators.totalSales)}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">
            Costo Total
          </span>
          <span className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 block mt-0.5">
            {formatMoney(financialIndicators.totalCosts)}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block">
            Ganancia Total
          </span>
          <span className={`text-base font-bold font-mono block mt-0.5 ${financialIndicators.totalProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
            {formatMoney(financialIndicators.totalProfit)}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider block">
            Margen Promedio
          </span>
          <span className="text-base font-bold font-mono text-blue-600 dark:text-blue-400 block mt-0.5">
            {financialIndicators.averageMargin}%
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-teal-500 uppercase tracking-wider block">
            Total Cobrado
          </span>
          <span className="text-base font-bold font-mono text-teal-600 dark:text-teal-400 block mt-0.5">
            {formatMoney(financialIndicators.totalPaid)}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">
            Ticket Promedio
          </span>
          <span className="text-base font-bold font-mono text-slate-800 dark:text-slate-200 block mt-0.5">
            {formatMoney(financialIndicators.averageTicket)}
          </span>
        </div>
      </div>

      {/* REPORT CONTENT VIEW */}
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Informe: {reportType.toUpperCase()}
            </h2>
            <p className="text-xs text-slate-400">
              Generado automáticamente según los datos registrados en tiempo real
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">
            {filteredProjects.length} registros evaluados
          </span>
        </div>

        {/* Dynamic Table based on Report Type */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Proyecto / Concepto</th>
                <th className="py-2.5 px-3">Cliente</th>
                <th className="py-2.5 px-3 text-right">Facturado</th>
                <th className="py-2.5 px-3 text-right">Costos</th>
                <th className="py-2.5 px-3 text-right">Ganancia</th>
                <th className="py-2.5 px-3 text-right">Abonado</th>
                <th className="py-2.5 px-3 text-right">Saldo</th>
                <th className="py-2.5 px-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProjects.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <DateDisplay date={p.date} />
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {p.name}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                    {p.clientName}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MoneyDisplay amount={p.invoiceValue} size="sm" />
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MoneyDisplay amount={p.totalCosts} size="sm" variant="negative" />
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MoneyDisplay
                      amount={p.profit}
                      size="sm"
                      variant={p.profit >= 0 ? 'positive' : 'negative'}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MoneyDisplay amount={p.totalPaid} size="sm" variant="positive" />
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <MoneyDisplay amount={p.balance} size="sm" />
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <StatusBadge status={p.status} size="sm" />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold">
              <tr>
                <td colSpan={3} className="py-3 px-3 uppercase text-slate-900 dark:text-white">
                  Totales Consolidados
                </td>
                <td className="py-3 px-3 text-right">
                  <MoneyDisplay amount={financialIndicators.totalSales} size="sm" />
                </td>
                <td className="py-3 px-3 text-right">
                  <MoneyDisplay amount={financialIndicators.totalCosts} size="sm" variant="negative" />
                </td>
                <td className="py-3 px-3 text-right">
                  <MoneyDisplay amount={financialIndicators.totalProfit} size="sm" variant="positive" />
                </td>
                <td className="py-3 px-3 text-right">
                  <MoneyDisplay amount={financialIndicators.totalPaid} size="sm" variant="positive" />
                </td>
                <td className="py-3 px-3 text-right">
                  <MoneyDisplay amount={financialIndicators.totalBalance} size="sm" />
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
