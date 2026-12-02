import React, { useState, useEffect } from 'react';
import { X, CreditCard } from 'lucide-react';
import { Project, Invoice, PaymentMethod } from '@/src/types';
import { createPayment } from '@/src/services/paymentsService';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { getTodayDateString, formatMoney } from '@/src/utils/formatters';
import { AttachmentUploader } from '@/src/components/common/AttachmentUploader';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { ProcessedAttachment } from '@/src/utils/fileAttachmentUtils';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  invoices: Invoice[];
  initialProjectId?: string;
  initialInvoiceId?: string;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  projects,
  invoices,
  initialProjectId,
  initialInvoiceId
}) => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [date, setDate] = useState(getTodayDateString());
  const [projectId, setProjectId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState<number | ''>('');
  const [method, setMethod] = useState<PaymentMethod>('Transferencia');
  const [reference, setReference] = useState('');
  const [observations, setObservations] = useState('');
  const [attachment, setAttachment] = useState<ProcessedAttachment | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialProjectId) {
      setProjectId(initialProjectId);
      // Auto-select invoice if matching
      const projectInvoices = invoices.filter(i => i.projectId === initialProjectId);
      if (initialInvoiceId) {
        setInvoiceId(initialInvoiceId);
        const inv = invoices.find(i => i.id === initialInvoiceId);
        if (inv && inv.balance > 0) setAmount(inv.balance);
      } else if (projectInvoices.length > 0) {
        setInvoiceId(projectInvoices[0].id);
        if (projectInvoices[0].balance > 0) setAmount(projectInvoices[0].balance);
      }
    } else if (projects.length > 0) {
      setProjectId(projects[0].id);
      const projInvs = invoices.filter(i => i.projectId === projects[0].id);
      if (projInvs.length > 0) {
        setInvoiceId(projInvs[0].id);
        if (projInvs[0].balance > 0) setAmount(projInvs[0].balance);
      }
    }
    setDate(getTodayDateString());
    setAttachment(null);
  }, [initialProjectId, initialInvoiceId, projects, invoices, isOpen]);

  // Filter invoices for current project
  const currentProjectInvoices = invoices.filter(i => i.projectId === projectId);
  const currentProject = projects.find(p => p.id === projectId);
  const currentInvoice = invoices.find(i => i.id === invoiceId);

  const handleProjectSelect = (pId: string) => {
    setProjectId(pId);
    const related = invoices.filter(i => i.projectId === pId);
    if (related.length > 0) {
      setInvoiceId(related[0].id);
      if (related[0].balance > 0) setAmount(related[0].balance);
    } else {
      setInvoiceId('');
      const p = projects.find(item => item.id === pId);
      if (p && p.balance > 0) setAmount(p.balance);
    }
  };

  const handleInvoiceSelect = (invId: string) => {
    setInvoiceId(invId);
    const inv = invoices.find(i => i.id === invId);
    if (inv && inv.balance > 0) {
      setAmount(inv.balance);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount) || 0;

    if (!projectId) {
      addToast('Por favor selecciona el proyecto', 'warning');
      return;
    }
    if (numAmount <= 0) {
      addToast('El valor del pago debe ser mayor a 0', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await createPayment({
        projectId,
        projectName: currentProject?.name || '',
        invoiceId: invoiceId || undefined,
        invoiceNumber: currentInvoice?.invoiceNumber || undefined,
        clientId: currentProject?.clientId || '',
        clientName: currentProject?.clientName || '',
        date,
        amount: numAmount,
        method,
        reference,
        observations,
        attachmentUrl: attachment?.dataUrl,
        attachmentName: attachment?.name,
        attachmentType: attachment?.type,
        attachmentSize: attachment?.size
      }, user?.displayName);

      addToast('Abono registrado exitosamente', 'success');
      setAttachment(null);
      onClose();
    } catch (err) {
      console.error(err);
      addToast('Error al registrar el abono', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const paymentMethods: PaymentMethod[] = ['Efectivo', 'Transferencia', 'PSE', 'Tarjeta', 'Otro'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Registrar Pago / Abono
              </h2>
              <p className="text-xs text-slate-500">
                Afecta directamente el saldo del proyecto, la factura y la cartera
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Proyecto *
              </label>
              <select
                required
                value={projectId}
                onChange={e => handleProjectSelect(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="">-- Seleccionar proyecto --</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Saldo: {formatMoney(p.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Factura Asociada
              </label>
              <select
                value={invoiceId}
                onChange={e => handleInvoiceSelect(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="">-- Sin factura específica --</option>
                {currentProjectInvoices.map(inv => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} (Pendiente: {formatMoney(inv.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fecha del Pago *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Valor del Pago (COP) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                <input
                  type="number"
                  min="1"
                  step="1000"
                  required
                  value={amount}
                  onChange={e => setAmount(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Método de Pago *
              </label>
              <select
                value={method}
                onChange={e => setMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              >
                {paymentMethods.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Referencia / N° Transacción
              </label>
              <input
                type="text"
                value={reference}
                onChange={e => setReference(e.target.value)}
                placeholder="Ej. Comprobante Bancolombia #891234, CUS PSE, o Recibo físico"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Observaciones
              </label>
              <textarea
                rows={2}
                value={observations}
                onChange={e => setObservations(e.target.value)}
                placeholder="Notas sobre el pago o confirmación contable..."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            {/* File Attachment Uploader for Payment Voucher */}
            <div className="sm:col-span-2">
              <AttachmentUploader
                label="Adjuntar Comprobante de Pago (PDF o Imagen JPG/PNG)"
                helperText="Adjunta la captura de la transferencia (Bancolombia, Nequi, Daviplata), soporte PSE o recibo firmado."
                attachmentUrl={attachment?.dataUrl}
                attachmentName={attachment?.name}
                attachmentType={attachment?.type}
                attachmentSize={attachment?.size}
                onAttachmentChange={setAttachment}
                onViewAttachment={() => setIsViewerOpen(true)}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              {isSubmitting ? 'Registrando...' : 'Registrar Abono'}
            </button>
          </div>
        </form>
      </div>

      {/* Attachment Viewer Modal */}
      <AttachmentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        attachmentUrl={attachment?.dataUrl}
        attachmentName={attachment?.name}
        attachmentType={attachment?.type}
        attachmentSize={attachment?.size}
        title="Comprobante de Pago Adjunto"
      />
    </div>
  );
};
