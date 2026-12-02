import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Calendar, 
  User, 
  CreditCard, 
  Coins, 
  Receipt, 
  History, 
  FileText, 
  Plus, 
  Edit,
  Clock,
  Boxes
} from 'lucide-react';
import { Project, Invoice, Payment, Expense, ActivityLog, Client, ProjectStatus, InventoryProduct } from '@/src/types';
import { getProjectById, subscribeToProjects, updateProjectStatus } from '@/src/services/projectsService';
import { subscribeToInvoices, deleteInvoice } from '@/src/services/invoicesService';
import { subscribeToPayments, deletePayment } from '@/src/services/paymentsService';
import { subscribeToExpenses, deleteExpense } from '@/src/services/expensesService';
import { subscribeToProducts } from '@/src/services/inventoryService';
import { getProjectActivityLogs, subscribeToActivityLogs } from '@/src/services/activityService';
import { subscribeToClients } from '@/src/services/clientsService';
import { StatusBadge } from '@/src/components/common/StatusBadge';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { InvoiceTable } from '@/src/components/invoices/InvoiceTable';
import { PaymentTable } from '@/src/components/payments/PaymentTable';
import { ExpenseTable } from '@/src/components/expenses/ExpenseTable';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ExpenseModal } from '@/src/components/expenses/ExpenseModal';
import { InvoiceModal } from '@/src/components/invoices/InvoiceModal';
import { ProjectModal } from '@/src/components/projects/ProjectModal';
import { ProjectConsumptionModal } from '@/src/components/inventory/ProjectConsumptionModal';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { LoadingState } from '@/src/components/common/LoadingState';
import { ErrorState } from '@/src/components/common/ErrorState';
import { formatDate, formatDateTime, formatMoney } from '@/src/utils/formatters';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useProjectStatuses } from '@/src/context/BrandContext';

type TabType = 'resumen' | 'facturacion' | 'pagos' | 'costos' | 'actividad';

export const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();
  const { projectStatuses } = useProjectStatuses();

  const [project, setProject] = useState<Project | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [inventoryProducts, setInventoryProducts] = useState<InventoryProduct[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('resumen');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isEditProjectOpen, setIsEditProjectOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invoiceToEdit, setInvoiceToEdit] = useState<Invoice | null>(null);
  const [isInventoryConsumptionOpen, setIsInventoryConsumptionOpen] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState<{
    url: string;
    name?: string;
    type?: string;
    size?: number;
    title?: string;
  } | null>(null);

  // Delete dialogs
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'invoice' | 'payment' | 'expense';
    item: any;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    const loadInitial = async () => {
      try {
        const p = await getProjectById(id);
        if (isMounted && p) setProject(p);
      } catch (err) {
        console.error(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadInitial();

    // Real-time subscriptions for project, clients, sub-entities, and activity
    const unsubProj = subscribeToProjects((allProjects) => {
      if (!isMounted) return;
      const matched = allProjects.find(p => p.id === id) || null;
      if (matched) {
        setProject(matched);
        setLoading(false);
      } else if (allProjects.length > 0) {
        setProject((prev) => (prev ? null : prev));
        setLoading(false);
      }
    });

    const unsubClients = subscribeToClients((allClients) => {
      if (isMounted) setClients(allClients);
    });

    const unsubLogs = subscribeToActivityLogs((allLogs) => {
      if (isMounted) {
        setActivityLogs(allLogs.filter(l => l.projectId === id));
      }
    });

    const unsubInv = subscribeToInvoices((allInv) => {
      if (isMounted) setInvoices(allInv.filter(i => i.projectId === id));
    });

    const unsubPay = subscribeToPayments((allPay) => {
      if (isMounted) setPayments(allPay.filter(p => p.projectId === id));
    });

    const unsubExp = subscribeToExpenses((allExp) => {
      if (isMounted) setExpenses(allExp.filter(e => e.projectId === id));
    });

    const unsubProd = subscribeToProducts((prods) => {
      if (isMounted) setInventoryProducts(prods);
    });

    return () => {
      isMounted = false;
      unsubProj();
      unsubClients();
      unsubLogs();
      unsubInv();
      unsubPay();
      unsubExp();
      unsubProd();
    };
  }, [id]);

  if (loading) {
    return <LoadingState message="Cargando detalles del proyecto..." />;
  }

  if (!project) {
    return (
      <ErrorState
        title="Proyecto no encontrado"
        message="El proyecto solicitado no existe o fue eliminado."
        onRetry={() => navigate('/projects')}
      />
    );
  }

  const handleStatusChange = async (newStatus: ProjectStatus) => {
    if (newStatus === project.status) return;
    try {
      await updateProjectStatus(
        project.id,
        newStatus,
        project.status,
        project.name,
        user?.displayName || 'Administrador'
      );
      setProject(prev => prev ? { ...prev, status: newStatus } : null);
      addToast(`Estado cambiado a ${newStatus}`, 'success');
      const updatedLogs = await getProjectActivityLogs(project.id);
      setActivityLogs(updatedLogs);
    } catch (err) {
      console.error(err);
      addToast('Error al actualizar el estado', 'error');
    }
  };

  const handleDeleteItem = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'invoice') {
        await deleteInvoice(deleteTarget.item.id, deleteTarget.item.invoiceNumber, user?.displayName);
        addToast('Factura eliminada', 'success');
      } else if (deleteTarget.type === 'payment') {
        await deletePayment(deleteTarget.item.id, project.id, deleteTarget.item.amount, deleteTarget.item.invoiceId, user?.displayName);
        addToast('Abono anulado', 'success');
      } else if (deleteTarget.type === 'expense') {
        await deleteExpense(deleteTarget.item.id, project.id, deleteTarget.item.amount, deleteTarget.item.description, user?.displayName);
        addToast('Costo eliminado', 'success');
      }
      const updatedP = await getProjectById(project.id);
      setProject(updatedP);
      const updatedLogs = await getProjectActivityLogs(project.id);
      setActivityLogs(updatedLogs);
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar elemento', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Back button */}
      <div>
        <button
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Proyectos
        </button>
      </div>

      {/* Main Project Header Card */}
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {project.name}
              </h1>
              <StatusBadge status={project.status} />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Cliente: {project.clientName || 'N/A'}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 font-mono">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Entrega: {formatDate(project.deliveryDate || project.date)}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-slate-400" />
                Responsable: {project.responsible || 'Admin'}
              </span>
            </div>
          </div>

          {/* Quick Actions & Status change */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Quick status dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
              <span className="text-[11px] font-semibold text-slate-500">Estado:</span>
              <select
                value={project.status}
                onChange={e => handleStatusChange(e.target.value as ProjectStatus)}
                className="bg-transparent font-bold text-slate-800 dark:text-slate-200 border-0 focus:outline-hidden cursor-pointer"
              >
                {projectStatuses.map(st => (
                  <option key={st.id} value={st.id} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                    {st.name}
                  </option>
                ))}
                {!projectStatuses.some(s => s.id === project.status) && (
                  <option value={project.status} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                    {project.status}
                  </option>
                )}
              </select>
            </div>

            <button
              onClick={() => setIsEditProjectOpen(true)}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors"
              title="Editar proyecto"
            >
              <Edit className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5" />
              + Abonar
            </button>

            <button
              onClick={() => setIsExpenseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs transition-colors"
            >
              <Coins className="w-3.5 h-3.5" />
              + Costo
            </button>
          </div>
        </div>

        {/* Financial KPI Highlights row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800/80">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Valor Factura
            </span>
            <span className="text-base font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
              {formatMoney(project.invoiceValue)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Costos Totales
            </span>
            <span className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 block mt-0.5">
              {formatMoney(project.totalCosts)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Ganancia Real
            </span>
            <span className={`text-base font-bold font-mono block mt-0.5 ${project.profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
              {formatMoney(project.profit)}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              Margen: {project.profitMargin}%
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Abonado
            </span>
            <span className="text-base font-bold font-mono text-teal-600 dark:text-teal-400 block mt-0.5">
              {formatMoney(project.totalPaid)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Saldo Pendiente
            </span>
            <span className={`text-base font-bold font-mono block mt-0.5 ${project.balance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
              {formatMoney(project.balance)}
            </span>
          </div>
        </div>
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
        <button
          onClick={() => setActiveTab('resumen')}
          className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'resumen'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" />
          Resumen
        </button>

        <button
          onClick={() => setActiveTab('facturacion')}
          className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'facturacion'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Facturación ({invoices.length})
        </button>

        <button
          onClick={() => setActiveTab('pagos')}
          className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'pagos'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Pagos y Abonos ({payments.length})
        </button>

        <button
          onClick={() => setActiveTab('costos')}
          className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'costos'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Coins className="w-4 h-4" />
          Costos y Gastos ({expenses.length})
        </button>

        <button
          onClick={() => setActiveTab('actividad')}
          className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'actividad'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          Historial de Actividad ({activityLogs.length})
        </button>
      </div>

      {/* TAB CONTENT PANELS */}
      <div className="pt-2">
        {/* TAB 1: RESUMEN */}
        {activeTab === 'resumen' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Ficha Técnica del Proyecto
              </h3>

              <div className="space-y-3 text-xs divide-y divide-slate-100 dark:divide-slate-800">
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Fecha de inicio:</span>
                  <DateDisplay date={project.date} />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Fecha de entrega pactada:</span>
                  <DateDisplay date={project.deliveryDate} />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Cliente contratante:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {project.clientName}
                  </span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Responsable operativo:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {project.responsible || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Estado actual:</span>
                  <StatusBadge status={project.status} size="sm" />
                </div>
              </div>

              {project.description && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Descripción del Alcance
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg">
                    {project.description}
                  </p>
                </div>
              )}

              {project.observations && (
                <div className="pt-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Observaciones Comerciales
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg">
                    {project.observations}
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Desglose Financiero y Utilidad
              </h3>

              <div className="space-y-3 text-xs divide-y divide-slate-100 dark:divide-slate-800">
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Valor de venta facturado:</span>
                  <MoneyDisplay amount={project.invoiceValue} size="sm" />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Costos directos acumulados:</span>
                  <MoneyDisplay amount={project.totalCosts} size="sm" variant="negative" />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">
                    Ganancia Bruta (Ventas - Costos):
                  </span>
                  <MoneyDisplay
                    amount={project.profit}
                    size="sm"
                    variant={project.profit >= 0 ? 'positive' : 'negative'}
                  />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Margen de ganancia:</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {project.profitMargin}%
                  </span>
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-500">Total recibido en pagos:</span>
                  <MoneyDisplay amount={project.totalPaid} size="sm" variant="positive" />
                </div>
                <div className="flex justify-between pt-2">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">
                    Saldo pendiente por recaudar:
                  </span>
                  <MoneyDisplay
                    amount={project.balance}
                    size="sm"
                    variant={project.balance > 0 ? 'default' : 'neutral'}
                  />
                </div>
              </div>

              {/* Progress of payments */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-500">Progreso de Cobro</span>
                  <span className="font-mono text-emerald-600">
                    {project.invoiceValue > 0 ? Math.round((project.totalPaid / project.invoiceValue) * 100) : 0}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    style={{
                      width: `${project.invoiceValue > 0 ? Math.min(100, (project.totalPaid / project.invoiceValue) * 100) : 0}%`
                    }}
                    className="h-full bg-emerald-500 rounded-full"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FACTURACIÓN */}
        {activeTab === 'facturacion' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Facturas Emitidas para este Proyecto
              </h3>
              <button
                onClick={() => {
                  setInvoiceToEdit(null);
                  setIsInvoiceModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                + Emitir Factura
              </button>
            </div>

            <InvoiceTable
              invoices={invoices}
              onRegisterPayment={(inv) => {
                setIsPaymentModalOpen(true);
              }}
              onEdit={(inv) => {
                setInvoiceToEdit(inv);
                setIsInvoiceModalOpen(true);
              }}
              onDelete={(inv) => {
                setDeleteTarget({ type: 'invoice', item: inv });
              }}
              onViewAttachment={(inv) => {
                if (inv.attachmentUrl) {
                  setViewingAttachment({
                    url: inv.attachmentUrl,
                    name: inv.attachmentName || `${inv.invoiceNumber}.pdf`,
                    type: inv.attachmentType || 'application/pdf',
                    size: inv.attachmentSize || 0,
                    title: `Factura ${inv.invoiceNumber}`
                  });
                }
              }}
            />
          </div>
        )}

        {/* TAB 3: PAGOS */}
        {activeTab === 'pagos' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Historial de Pagos y Abonos Recibidos
              </h3>
              <button
                onClick={() => setIsPaymentModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                + Registrar Pago
              </button>
            </div>

            <PaymentTable
              payments={payments}
              onDelete={(p) => {
                setDeleteTarget({ type: 'payment', item: p });
              }}
              onViewAttachment={(p) => {
                if (p.attachmentUrl) {
                  setViewingAttachment({
                    url: p.attachmentUrl,
                    name: p.attachmentName || 'Comprobante.jpg',
                    type: p.attachmentType || 'image/jpeg',
                    size: p.attachmentSize || 0,
                    title: `Comprobante de Pago (${p.reference || p.projectName || 'Abono'})`
                  });
                }
              }}
            />
          </div>
        )}

        {/* TAB 4: COSTOS */}
        {activeTab === 'costos' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Costos y Gastos Asignados
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsInventoryConsumptionOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 rounded-lg shadow-2xs transition-colors"
                >
                  <Boxes className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Consumir de Inventario</span>
                </button>
                <button
                  onClick={() => setIsExpenseModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Registrar Costo</span>
                </button>
              </div>
            </div>

            <ExpenseTable
              expenses={expenses}
              onDelete={(e) => {
                setDeleteTarget({ type: 'expense', item: e });
              }}
            />
          </div>
        )}

        {/* TAB 5: ACTIVIDAD */}
        {activeTab === 'actividad' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Historial de Auditoría y Trazabilidad
            </h3>

            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Aún no hay actividades registradas para este proyecto.
              </p>
            ) : (
              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                {activityLogs.map((log) => (
                  <div key={log.id} className="relative group">
                    <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white dark:border-slate-900" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {log.action}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      {log.details && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {log.details}
                        </p>
                      )}
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                        Por: {log.user || 'Administrador'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODALS */}
      <ProjectModal
        isOpen={isEditProjectOpen}
        onClose={() => setIsEditProjectOpen(false)}
        projectToEdit={project}
        clients={clients}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        projects={project ? [project] : []}
        invoices={invoices}
        initialProjectId={project.id}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        projects={project ? [project] : []}
        initialProjectId={project.id}
      />

      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setInvoiceToEdit(null);
        }}
        invoiceToEdit={invoiceToEdit}
        projects={project ? [project] : []}
        clients={clients}
      />

      {project && (
        <ProjectConsumptionModal
          isOpen={isInventoryConsumptionOpen}
          onClose={() => setIsInventoryConsumptionOpen(false)}
          projects={[project]}
          products={inventoryProducts}
          initialProject={project}
          onConsumed={() => {
            getProjectById(project.id).then(updated => {
              if (updated) setProject(updated);
            });
          }}
        />
      )}

      <AttachmentViewerModal
        isOpen={!!viewingAttachment}
        onClose={() => setViewingAttachment(null)}
        attachmentUrl={viewingAttachment?.url}
        attachmentName={viewingAttachment?.name}
        attachmentType={viewingAttachment?.type}
        attachmentSize={viewingAttachment?.size}
        title={viewingAttachment?.title || 'Documento Adjunto'}
      />

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="¿Confirmar eliminación?"
        message="¿Estás seguro de que deseas eliminar este registro? Los cálculos financieros se actualizarán automáticamente."
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteItem}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
