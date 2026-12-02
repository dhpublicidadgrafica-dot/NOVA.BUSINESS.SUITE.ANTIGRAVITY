import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  TrendingUp, 
  DollarSign, 
  Wallet, 
  Clock, 
  FolderKanban, 
  CheckCircle2, 
  ArrowUpRight, 
  Plus, 
  Calendar,
  AlertCircle,
  ShoppingBag
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { Project, Invoice, Payment, Expense, Client, DatePeriodFilter } from '@/src/types';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { subscribeToPayments } from '@/src/services/paymentsService';
import { subscribeToExpenses } from '@/src/services/expensesService';
import { subscribeToClients } from '@/src/services/clientsService';
import { DashboardCard } from '@/src/components/common/DashboardCard';
import { FinancialCharts } from '@/src/components/dashboard/FinancialCharts';
import { StatusDistributionChart } from '@/src/components/dashboard/StatusDistributionChart';
import { AccountsReceivableWidget } from '@/src/components/dashboard/AccountsReceivableWidget';
import { ProjectTable } from '@/src/components/projects/ProjectTable';
import { ProjectModal } from '@/src/components/projects/ProjectModal';
import { SaleModal } from '@/src/components/sales/SaleModal';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ClientModal } from '@/src/components/clients/ClientModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { StatusBadge } from '@/src/components/common/StatusBadge';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { deleteProject } from '@/src/services/projectsService';
import { useToast } from '@/src/context/ToastContext';
import { useProjectStatuses } from '@/src/context/BrandContext';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();
  const { isCompletedStatus, isCanceledStatus, isInProgressStatus } = useProjectStatuses();
  const navigate = useNavigate();

  const [period, setPeriod] = useState<DatePeriodFilter>('this_month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  // Live collections
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);

  // Modals state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentPreselectedProject, setPaymentPreselectedProject] = useState<string | undefined>();
  const [paymentPreselectedInvoice, setPaymentPreselectedInvoice] = useState<string | undefined>();
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  useEffect(() => {
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);
    const unsubI = subscribeToInvoices(setInvoices, currentCompany?.id);
    const unsubPay = subscribeToPayments(setPayments, currentCompany?.id);
    const unsubE = subscribeToExpenses(setExpenses, currentCompany?.id);
    const unsubC = subscribeToClients(setClients, currentCompany?.id);

    return () => {
      unsubP();
      unsubI();
      unsubPay();
      unsubE();
      unsubC();
    };
  }, [currentCompany?.id]);

  // Filter ranges
  const dateRange = useMemo(() => {
    const now = new Date();
    const start = new Date();
    const end = new Date();

    if (period === 'this_month') {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
    } else if (period === 'last_month') {
      start.setMonth(now.getMonth() - 1, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth(), 0);
      end.setHours(23, 59, 59, 999);
    } else if (period === 'last_3_months') {
      start.setMonth(now.getMonth() - 3, 1);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (period === 'this_year') {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
    } else if (period === 'custom' && customStartDate && customEndDate) {
      const s = new Date(`${customStartDate}T00:00:00`);
      const e = new Date(`${customEndDate}T23:59:59`);
      return { start: s, end: e };
    } else {
      // 'all'
      return null;
    }
    return { start, end };
  }, [period, customStartDate, customEndDate]);

  // Compute period KPIs
  const kpis = useMemo(() => {
    let filteredProjects = projects;
    let filteredPayments = payments;
    let filteredExpenses = expenses;

    if (dateRange) {
      filteredProjects = projects.filter(p => {
        const d = new Date(p.date.includes('T') ? p.date : `${p.date}T12:00:00`);
        return d >= dateRange.start && d <= dateRange.end;
      });

      filteredPayments = payments.filter(pay => {
        const d = new Date(pay.date.includes('T') ? pay.date : `${pay.date}T12:00:00`);
        return d >= dateRange.start && d <= dateRange.end;
      });

      filteredExpenses = expenses.filter(exp => {
        const d = new Date(exp.date.includes('T') ? exp.date : `${exp.date}T12:00:00`);
        return d >= dateRange.start && d <= dateRange.end;
      });
    }

    // 1. VENTAS FACTURADAS
    const totalSales = filteredProjects
      .filter(p => !isCanceledStatus(p.status))
      .reduce((acc, p) => acc + (p.invoiceValue || 0), 0);

    // 2. GANANCIAS = Ventas facturadas - Costos del proyecto
    const totalCosts = filteredProjects
      .filter(p => !isCanceledStatus(p.status))
      .reduce((acc, p) => acc + (p.totalCosts || 0), 0);
    const totalProfit = totalSales - totalCosts;

    // 3. DINERO RECIBIDO (Pagos efectivamente recaudados en el período)
    const totalReceived = filteredPayments.reduce((acc, pay) => acc + (pay.amount || 0), 0);

    // 4. SALDO POR COBRAR (Cartera pendiente total)
    const totalReceivable = projects
      .filter(p => !isCanceledStatus(p.status))
      .reduce((acc, p) => acc + (p.balance || 0), 0);

    // 5. PROYECTOS ACTIVOS (no terminados, entregados ni cancelados)
    const activeProjectsCount = projects.filter(p => isInProgressStatus(p.status)).length;

    // 6. PROYECTOS TERMINADOS / ENTREGADOS
    const completedProjectsCount = projects.filter(p => isCompletedStatus(p.status)).length;

    return {
      totalSales,
      totalProfit,
      totalReceived,
      totalReceivable,
      activeProjectsCount,
      completedProjectsCount
    };
  }, [projects, payments, expenses, dateRange, isCanceledStatus, isInProgressStatus, isCompletedStatus]);

  // Overall totals for accounts receivable widget
  const overallPortfolio = useMemo(() => {
    const validProjects = projects.filter(p => !isCanceledStatus(p.status));
    const billed = validProjects.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
    const received = validProjects.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
    const pending = validProjects.reduce((acc, p) => acc + (p.balance || 0), 0);
    return { billed, received, pending };
  }, [projects, isCanceledStatus]);

  // Pending invoices (balance > 0)
  const pendingInvoices = useMemo(() => {
    return invoices
      .filter(inv => inv.balance > 0)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 6);
  }, [invoices]);

  // Recent 10 projects
  const recentProjects = useMemo(() => {
    return projects.slice(0, 10);
  }, [projects]);

  const handleDeleteConfirm = async () => {
    if (!projectToDelete) return;
    try {
      await deleteProject(projectToDelete.id, projectToDelete.name, user?.displayName);
      addToast('Proyecto eliminado exitosamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar el proyecto', 'error');
    } finally {
      setProjectToDelete(null);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Banner & Period Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Buenos días, {user?.displayName || 'Administrador'}
            </h1>
            <span className="hidden sm:inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              Control Principal
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Aquí tienes el resumen financiero y operativo de tu empresa en tiempo real.
          </p>
        </div>

        {/* Action button & Period selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400 ml-2" />
            <select
              value={period}
              onChange={e => setPeriod(e.target.value as DatePeriodFilter)}
              className="text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 py-1 px-2 border-0 rounded-md focus:outline-hidden cursor-pointer"
            >
              <option value="this_month" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Este mes</option>
              <option value="last_month" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Mes anterior</option>
              <option value="last_3_months" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Últimos 3 meses</option>
              <option value="this_year" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Este año</option>
              <option value="all" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Histórico completo</option>
              <option value="custom" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">Personalizado</option>
            </select>
          </div>

          {period === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customStartDate}
                onChange={e => setCustomStartDate(e.target.value)}
                className="text-xs py-1 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300"
              />
              <span className="text-slate-400 text-xs">a</span>
              <input
                type="date"
                value={customEndDate}
                onChange={e => setCustomEndDate(e.target.value)}
                className="text-xs py-1 px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setProjectToEdit(null);
              setIsProjectModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Proyecto
          </button>

          <button
            type="button"
            onClick={() => setIsSaleModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-98 rounded-lg shadow-xs transition-all cursor-pointer"
            title="Registrar venta directa de productos y servicios"
          >
            <ShoppingBag className="w-4 h-4" />
            Nueva Venta
          </button>
        </div>
      </div>

      {/* 6 MAIN KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <DashboardCard
          title="Ventas del Período"
          value={kpis.totalSales}
          isCurrency
          comparisonText="Facturación acumulada"
          trend="up"
          icon={TrendingUp}
          iconBg="bg-blue-50 dark:bg-blue-950/40"
          iconColor="text-blue-600 dark:text-blue-400"
        />

        <DashboardCard
          title="Ganancias Reales"
          value={kpis.totalProfit}
          isCurrency
          comparisonText="Ventas - Costos"
          trend={kpis.totalProfit >= 0 ? 'up' : 'down'}
          icon={DollarSign}
          iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          iconColor="text-emerald-600 dark:text-emerald-400"
        />

        <DashboardCard
          title="Dinero Recibido"
          value={kpis.totalReceived}
          isCurrency
          comparisonText="Abonos recaudados"
          trend="up"
          icon={Wallet}
          iconBg="bg-teal-50 dark:bg-teal-950/40"
          iconColor="text-teal-600 dark:text-teal-400"
        />

        <DashboardCard
          title="Saldo por Cobrar"
          value={kpis.totalReceivable}
          isCurrency
          comparisonText="Cartera total pendiente"
          trend={kpis.totalReceivable > 0 ? 'down' : 'neutral'}
          icon={Clock}
          iconBg="bg-amber-50 dark:bg-amber-950/40"
          iconColor="text-amber-600 dark:text-amber-400"
        />

        <DashboardCard
          title="Proyectos Activos"
          value={kpis.activeProjectsCount}
          comparisonText="En producción / taller"
          icon={FolderKanban}
          iconBg="bg-indigo-50 dark:bg-indigo-950/40"
          iconColor="text-indigo-600 dark:text-indigo-400"
        />

        <DashboardCard
          title="Proyectos Terminados"
          value={kpis.completedProjectsCount}
          comparisonText="Completados con éxito"
          icon={CheckCircle2}
          iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          iconColor="text-emerald-600 dark:text-emerald-400"
        />
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <FinancialCharts
            projects={projects}
            payments={payments}
            expenses={expenses}
          />
        </div>
        <div>
          <AccountsReceivableWidget
            totalBilled={overallPortfolio.billed}
            totalReceived={overallPortfolio.received}
            totalPending={overallPortfolio.pending}
          />
        </div>
      </div>

      {/* PIPELINE & STATUS DISTRIBUTION */}
      <StatusDistributionChart projects={projects} />

      {/* TWO COLUMNS: PENDING INVOICES & RECENT PROJECTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* PENDING INVOICES (1 col) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Facturas Pendientes
                </h3>
                <p className="text-xs text-slate-500">
                  Cuentas activas con saldo por cobrar
                </p>
              </div>
              <button
                onClick={() => navigate('/invoices')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                Ver todas
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingInvoices.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No hay facturas pendientes en este momento.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingInvoices.map(inv => (
                  <div
                    key={inv.id}
                    className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {inv.invoiceNumber}
                        </span>
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[170px]">
                          {inv.clientName}
                        </p>
                      </div>
                      <StatusBadge status={inv.status} size="sm" />
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Saldo</span>
                        <MoneyDisplay amount={inv.balance} size="sm" variant="default" />
                      </div>
                      <button
                        onClick={() => {
                          setPaymentPreselectedProject(inv.projectId);
                          setPaymentPreselectedInvoice(inv.id);
                          setIsPaymentModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-md transition-colors shadow-2xs"
                      >
                        Registrar abono
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RECENT PROJECTS (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Proyectos Recientes
              </h3>
              <p className="text-xs text-slate-500">
                Últimos proyectos registrados en la plataforma
              </p>
            </div>
            <button
              onClick={() => navigate('/projects')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              Ver todos ({projects.length})
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <ProjectTable
            projects={recentProjects}
            onView={(p) => navigate(`/projects/${p.id}`)}
            onEdit={(p) => {
              setProjectToEdit(p);
              setIsProjectModalOpen(true);
            }}
            onRegisterPayment={(p) => {
              setPaymentPreselectedProject(p.id);
              setPaymentPreselectedInvoice(undefined);
              setIsPaymentModalOpen(true);
            }}
            onDelete={(p) => setProjectToDelete(p)}
          />
        </div>
      </div>

      {/* MODALS */}
      <SaleModal
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
      />

      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setProjectToEdit(null);
        }}
        projectToEdit={projectToEdit}
        clients={clients}
        onOpenNewClientModal={() => setIsClientModalOpen(true)}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setPaymentPreselectedProject(undefined);
          setPaymentPreselectedInvoice(undefined);
        }}
        projects={projects}
        invoices={invoices}
        initialProjectId={paymentPreselectedProject}
        initialInvoiceId={paymentPreselectedInvoice}
      />

      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={!!projectToDelete}
        title="¿Eliminar proyecto?"
        message={`¿Estás seguro de que deseas eliminar "${projectToDelete?.name}"? Esta acción borrará el registro de la base de datos.`}
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
};
