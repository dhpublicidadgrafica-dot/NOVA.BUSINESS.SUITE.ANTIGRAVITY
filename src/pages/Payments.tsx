import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Search, CreditCard, Filter } from 'lucide-react';
import { Payment, Project, Invoice } from '@/src/types';
import { subscribeToPayments, deletePayment } from '@/src/services/paymentsService';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { PaymentTable } from '@/src/components/payments/PaymentTable';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { formatMoney } from '@/src/utils/formatters';

export const Payments: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<{
    url: string;
    name?: string;
    type?: string;
    size?: number;
    title?: string;
  } | null>(null);

  useEffect(() => {
    const unsubPay = subscribeToPayments(setPayments, currentCompany?.id);
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);
    const unsubI = subscribeToInvoices(setInvoices, currentCompany?.id);

    return () => {
      unsubPay();
      unsubP();
      unsubI();
    };
  }, [currentCompany?.id]);

  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesProj = p.projectName && p.projectName.toLowerCase().includes(term);
        const matchesCli = p.clientName && p.clientName.toLowerCase().includes(term);
        const matchesRef = p.reference && p.reference.toLowerCase().includes(term);
        const matchesInv = p.invoiceNumber && p.invoiceNumber.toLowerCase().includes(term);
        if (!matchesProj && !matchesCli && !matchesRef && !matchesInv) return false;
      }
      if (methodFilter && p.method !== methodFilter) {
        return false;
      }
      return true;
    });
  }, [payments, searchTerm, methodFilter]);

  const totalCollected = useMemo(() => {
    return filteredPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
  }, [filteredPayments]);

  const handleDeleteConfirm = async () => {
    if (!paymentToDelete) return;
    try {
      await deletePayment(
        paymentToDelete.id, 
        paymentToDelete.projectId, 
        paymentToDelete.amount, 
        paymentToDelete.invoiceId, 
        user?.displayName
      );
      addToast('Abono anulado y saldos recalculados', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al anular abono', 'error');
    } finally {
      setPaymentToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Pagos y Abonos Recibidos
          </h1>
          <p className="text-xs text-slate-500">
            Registro de recaudo, métodos de pago y conciliación directa con facturas
          </p>
        </div>

        <button
          onClick={() => setIsPaymentModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-98 rounded-lg shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          + REGISTRAR PAGO
        </button>
      </div>

      {/* Recaudo KPI banner */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between shadow-2xs">
        <div>
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Total Recaudado en los Pagos Mostrados
          </span>
          <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5">
            {formatMoney(totalCollected)}
          </span>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-500 font-medium block">
            Registros de pago:
          </span>
          <span className="text-lg font-bold font-mono text-slate-800 dark:text-slate-200">
            {filteredPayments.length} transacciones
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
            placeholder="Buscar por proyecto, cliente, N° comprobante o factura..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
          />
        </div>

        <select
          value={methodFilter}
          onChange={e => setMethodFilter(e.target.value)}
          className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
        >
          <option value="">Todos los métodos</option>
          <option value="Transferencia">Transferencia</option>
          <option value="PSE">PSE</option>
          <option value="Efectivo">Efectivo</option>
          <option value="Tarjeta">Tarjeta</option>
          <option value="Otro">Otro</option>
        </select>
      </div>

      {/* Payments Table */}
      {filteredPayments.length === 0 ? (
        <EmptyState
          title="No se encontraron pagos"
          description={searchTerm || methodFilter ? "No hay pagos que coincidan con la búsqueda." : "Registra el primer abono recibido para actualizar el saldo del proyecto."}
          actionLabel="+ REGISTRAR PAGO"
          onAction={() => setIsPaymentModalOpen(true)}
          icon={CreditCard}
        />
      ) : (
        <PaymentTable
          payments={filteredPayments}
          onDelete={(p) => setPaymentToDelete(p)}
          onViewAttachment={(p) => {
            if (p.attachmentUrl) {
              setViewingAttachment({
                url: p.attachmentUrl,
                name: p.attachmentName || 'Comprobante.jpg',
                type: p.attachmentType || 'image/jpeg',
                size: p.attachmentSize || 0,
                title: `Comprobante de Pago - ${p.projectName || 'Abono'}`
              });
            }
          }}
        />
      )}

      {/* Modals */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        projects={projects}
        invoices={invoices}
      />

      <AttachmentViewerModal
        isOpen={!!viewingAttachment}
        onClose={() => setViewingAttachment(null)}
        attachmentUrl={viewingAttachment?.url}
        attachmentName={viewingAttachment?.name}
        attachmentType={viewingAttachment?.type}
        attachmentSize={viewingAttachment?.size}
        title={viewingAttachment?.title || 'Comprobante de Pago Adjunto'}
      />

      <ConfirmDialog
        isOpen={!!paymentToDelete}
        title="¿Anular abono?"
        message={`¿Estás seguro de que deseas anular este abono de ${formatMoney(paymentToDelete?.amount)}? El saldo pendiente del proyecto aumentará automáticamente.`}
        confirmLabel="Sí, anular pago"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setPaymentToDelete(null)}
      />
    </div>
  );
};
