import React, { useRef, useState } from 'react';
import { X, Printer, CheckCircle, Clock, ShoppingBag, Building2, Phone, Mail, MapPin, Paperclip, FileText, Image as ImageIcon } from 'lucide-react';
import { Project, Client, Invoice } from '@/src/types';
import { formatMoney } from '@/src/utils/formatters';
import { formatFileSize } from '@/src/utils/fileAttachmentUtils';
import { useBrand } from '@/src/context/BrandContext';
import { useTenant } from '@/src/context/TenantContext';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';

interface SaleReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Project | null;
  client?: Client | null;
  invoice?: Invoice | null;
}

export const SaleReceiptModal: React.FC<SaleReceiptModalProps> = ({
  isOpen,
  onClose,
  sale,
  client,
  invoice
}) => {
  const brand = useBrand();
  const { currentCompany } = useTenant();
  const printRef = useRef<HTMLDivElement>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  if (!isOpen || !sale) return null;

  const attachmentUrl = sale.attachmentUrl || invoice?.attachmentUrl;
  const attachmentName = sale.attachmentName || invoice?.attachmentName || 'Comprobante_Venta';
  const attachmentType = sale.attachmentType || invoice?.attachmentType || 'image/jpeg';
  const attachmentSize = sale.attachmentSize || invoice?.attachmentSize;

  const handlePrint = () => {
    window.print();
  };

  const isPaid = (sale.balance ?? 0) <= 0;
  const items = sale.items || [];

  const companyName = currentCompany?.name || brand.companyName || 'DH Publicidad Gráfica';
  const companyNit = currentCompany?.taxId || '900.123.456-7';
  const companyPhone = currentCompany?.phone || brand.tagline;
  const companyEmail = currentCompany?.email || 'contacto@dhpublicidad.com';
  const companyAddress = currentCompany?.address || 'Colombia';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Header toolbar */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40 print:hidden">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Comprobante de Venta
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div ref={printRef} className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 text-slate-900 dark:text-white print:p-0 print:text-black">
          {/* Header of Receipt */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {companyName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                NIT: <strong>{companyNit}</strong>
              </p>
              {companyPhone && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tel: {companyPhone}
                </p>
              )}
              {companyEmail && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Email: {companyEmail}
                </p>
              )}
            </div>

            <div className="sm:text-right bg-slate-50 dark:bg-slate-800/60 sm:bg-transparent p-3 sm:p-0 rounded-lg">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
                Recibo de Venta
              </span>
              <p className="text-base font-black font-mono text-slate-900 dark:text-white">
                {invoice?.invoiceNumber || `VNT-${sale.id.slice(0, 6).toUpperCase()}`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Fecha: <strong>{sale.date}</strong>
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border">
                {isPaid ? (
                  <span className="text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" /> Pagada / Contado
                  </span>
                ) : (
                  <span className="text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200 dark:border-amber-800 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Saldo Pendiente
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Client & Concept Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Cliente
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {sale.clientName || client?.name || 'Cliente Ocasional'}
              </p>
              {client?.identification && (
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  NIT/Doc: {client.identification}
                </p>
              )}
              {client?.phone && (
                <p className="text-slate-600 dark:text-slate-400">
                  Tel: {client.phone}
                </p>
              )}
              {client?.city && (
                <p className="text-slate-600 dark:text-slate-400">
                  Ciudad: {client.city}
                </p>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Detalle Comercial
              </span>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {sale.name}
              </p>
              {sale.responsible && (
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                  Atendido por: {sale.responsible}
                </p>
              )}
              {invoice?.paymentMethod && (
                <p className="text-slate-600 dark:text-slate-400">
                  Método de pago: <strong>{invoice.paymentMethod}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              Ítems y Productos Vendidos
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase">
                    <th className="py-2.5 px-3">Cant.</th>
                    <th className="py-2.5 px-3">Descripción</th>
                    <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {items.length > 0 ? (
                    items.map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="py-2.5 px-3 font-bold text-center w-14">
                          {it.quantity}
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            {it.name || it.productName}
                          </span>
                          {it.sku && (
                            <span className="text-[10px] text-slate-400">
                              SKU: {it.sku}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                          {formatMoney(it.unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                          {formatMoney(it.total)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2.5 px-3 font-bold text-center w-14">1</td>
                      <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-white">
                        {sale.name}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                        {formatMoney(sale.invoiceValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {formatMoney(sale.invoiceValue)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary & Totals */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
            <div className="text-xs text-slate-500 max-w-sm">
              {sale.observations && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/60 dark:border-slate-800">
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Observaciones:
                  </span>
                  <p>{sale.observations}</p>
                </div>
              )}

              {/* Attached file (PDF/Image) if available */}
              {attachmentUrl && (
                <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl border border-emerald-200/80 dark:border-emerald-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300 shrink-0">
                      {attachmentType === 'application/pdf' ? <FileText className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                        {attachmentName}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {formatFileSize(attachmentSize)} · {attachmentType === 'application/pdf' ? 'Documento PDF' : 'Imagen JPG/PNG'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsViewerOpen(true)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors shrink-0 print:hidden cursor-pointer"
                  >
                    Ver Soporte
                  </button>
                </div>
              )}

              <p className="mt-3 text-[10px] text-slate-400">
                Gracias por su compra. Conserve este documento como soporte de entrega.
              </p>
            </div>

            <div className="w-full sm:w-64 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal:</span>
                <span>{formatMoney(sale.invoiceValue)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800 font-sans">
                <span>TOTAL:</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  {formatMoney(sale.invoiceValue)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 pt-1">
                <span className="font-sans">Pagado / Abono:</span>
                <span>{formatMoney(sale.totalPaid ?? 0)}</span>
              </div>
              {(sale.balance ?? 0) > 0 && (
                <div className="flex justify-between text-rose-600 font-bold pt-1 border-t border-dashed border-slate-200 dark:border-slate-700">
                  <span className="font-sans">Saldo Pendiente:</span>
                  <span>{formatMoney(sale.balance ?? 0)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Co-Branding Footer */}
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2 text-[10px] text-slate-400">
            <img src="/logo.png" alt="NOVA" className="w-3.5 h-3.5 object-contain opacity-80" />
            <span>
              Documento generado con <strong className="text-slate-600 dark:text-slate-300">NOVA BUSINESS SUITE</strong> · novasuite.com.co
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/50 dark:bg-slate-850 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir Comprobante
          </button>
        </div>
      </div>

      {/* Attachment Viewer Modal */}
      <AttachmentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        attachmentUrl={attachmentUrl}
        attachmentName={attachmentName}
        attachmentType={attachmentType}
        attachmentSize={attachmentSize}
        title="Soporte Adjunto de Venta"
      />
    </div>
  );
};
