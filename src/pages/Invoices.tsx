import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Search, Receipt, Filter, ShoppingBag } from 'lucide-react';
import { Invoice, Project, Client, InvoiceStatus } from '@/src/types';
import { subscribeToInvoices, deleteInvoice } from '@/src/services/invoicesService';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToClients } from '@/src/services/clientsService';
import { InvoiceTable } from '@/src/components/invoices/InvoiceTable';
import { InvoiceModal } from '@/src/components/invoices/InvoiceModal';
import { SaleModal } from '@/src/components/sales/SaleModal';
import { InvoicePrintModal } from '@/src/components/invoices/InvoicePrintModal';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useBrand } from '@/src/context/BrandContext';
import { formatMoney } from '@/src/utils/formatters';

export const Invoices: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();
  const brand = useBrand();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [clientFilter, setClientFilter] = useState('');

  // Modals
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [invoiceToEdit, setInvoiceToEdit] = useState<Invoice | null>(null);
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentPreselectedInvoice, setPaymentPreselectedInvoice] = useState<Invoice | null>(null);
  const [invoiceToDelete, setInvoiceToDelete] = useState<Invoice | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<{
    url: string;
    name?: string;
    type?: string;
    size?: number;
    title?: string;
  } | null>(null);

  useEffect(() => {
    const unsubI = subscribeToInvoices(setInvoices, currentCompany?.id);
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);
    const unsubC = subscribeToClients(setClients, currentCompany?.id);

    return () => {
      unsubI();
      unsubP();
      unsubC();
    };
  }, [currentCompany?.id]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesNum = inv.invoiceNumber.toLowerCase().includes(term);
        const matchesCli = inv.clientName && inv.clientName.toLowerCase().includes(term);
        const matchesProj = inv.projectName && inv.projectName.toLowerCase().includes(term);
        if (!matchesNum && !matchesCli && !matchesProj) return false;
      }
      if (statusFilter && inv.status !== statusFilter) {
        return false;
      }
      if (clientFilter && inv.clientId !== clientFilter) {
        return false;
      }
      return true;
    });
  }, [invoices, searchTerm, statusFilter, clientFilter]);

  // Aggregate stats
  const totals = useMemo(() => {
    const totalBilled = filteredInvoices.reduce((acc, i) => acc + (i.value || 0), 0);
    const totalPaid = filteredInvoices.reduce((acc, i) => acc + (i.totalPaid || 0), 0);
    const totalBalance = filteredInvoices.reduce((acc, i) => acc + (i.balance || 0), 0);
    const overdueCount = filteredInvoices.filter(i => i.status === 'VENCIDA').length;

    return { totalBilled, totalPaid, totalBalance, overdueCount };
  }, [filteredInvoices]);

  const handleDeleteConfirm = async () => {
    if (!invoiceToDelete) return;
    try {
      await deleteInvoice(invoiceToDelete.id, invoiceToDelete.invoiceNumber, user?.displayName);
      addToast('Factura eliminada correctamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar factura', 'error');
    } finally {
      setInvoiceToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Módulo de Facturación
          </h1>
          <p className="text-xs text-slate-500">
            Control de cuentas por cobrar, vencimientos, abonos parciales y liquidación
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsSaleModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-98 rounded-lg shadow-xs transition-all cursor-pointer"
            title="Registrar venta de productos y servicios con factura directa"
          >
            <ShoppingBag className="w-4 h-4" />
            + NUEVA VENTA
          </button>

          <button
            onClick={() => {
              setInvoiceToEdit(null);
              setIsInvoiceModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            + NUEVA FACTURA
          </button>
        </div>
      </div>

      {/* Mini KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Total Facturado
          </span>
          <span className="text-lg font-bold font-mono text-slate-900 dark:text-white block mt-1">
            {formatMoney(totals.totalBilled)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
            Total Recaudado
          </span>
          <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 block mt-1">
            {formatMoney(totals.totalPaid)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
            Saldo Pendiente
          </span>
          <span className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 block mt-1">
            {formatMoney(totals.totalBalance)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
            Facturas Vencidas
          </span>
          <span className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400 block mt-1">
            {totals.overdueCount}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col md:flex-row gap-3 shadow-2xs">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por número de factura, cliente o proyecto..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as InvoiceStatus | '')}
          className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
        >
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendiente</option>
          <option value="ABONO PARCIAL">Abono Parcial</option>
          <option value="PAGADA">Pagada</option>
          <option value="VENCIDA">Vencida</option>
        </select>

        <select
          value={clientFilter}
          onChange={e => setClientFilter(e.target.value)}
          className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
        >
          <option value="">Todos los clientes</option>
          {clients.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Invoices Table */}
      {filteredInvoices.length === 0 ? (
        <EmptyState
          title="No se encontraron facturas"
          description={searchTerm || statusFilter ? "Prueba cambiando tus filtros." : "Registra la primera factura asociada a un proyecto."}
          actionLabel="+ NUEVA FACTURA"
          onAction={() => {
            setInvoiceToEdit(null);
            setIsInvoiceModalOpen(true);
          }}
          icon={Receipt}
        />
      ) : (
        <InvoiceTable
          invoices={filteredInvoices}
          onRegisterPayment={(inv) => {
            setPaymentPreselectedInvoice(inv);
            setIsPaymentModalOpen(true);
          }}
          onEdit={(inv) => {
            setInvoiceToEdit(inv);
            setIsInvoiceModalOpen(true);
          }}
          onDelete={(inv) => setInvoiceToDelete(inv)}
          onViewPrint={(inv) => setInvoiceToPrint(inv)}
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
      )}

      {/* MODALS */}
      <SaleModal
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
      />

      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setInvoiceToEdit(null);
        }}
        invoiceToEdit={invoiceToEdit}
        projects={projects}
        clients={clients}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setPaymentPreselectedInvoice(null);
        }}
        projects={projects}
        invoices={invoices}
        initialProjectId={paymentPreselectedInvoice?.projectId}
        initialInvoiceId={paymentPreselectedInvoice?.id}
      />

      <AttachmentViewerModal
        isOpen={!!viewingAttachment}
        onClose={() => setViewingAttachment(null)}
        attachmentUrl={viewingAttachment?.url}
        attachmentName={viewingAttachment?.name}
        attachmentType={viewingAttachment?.type}
        attachmentSize={viewingAttachment?.size}
        title={viewingAttachment?.title || 'Factura Adjunta'}
      />

      {invoiceToPrint && (
        <InvoicePrintModal
          isOpen={!!invoiceToPrint}
          onClose={() => setInvoiceToPrint(null)}
          invoice={invoiceToPrint}
        />
      )}

      <ConfirmDialog
        isOpen={!!invoiceToDelete}
        title="¿Eliminar factura?"
        message={`¿Estás seguro de que deseas eliminar la factura ${invoiceToDelete?.invoiceNumber}?`}
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setInvoiceToDelete(null)}
      />
    </div>
  );
};
