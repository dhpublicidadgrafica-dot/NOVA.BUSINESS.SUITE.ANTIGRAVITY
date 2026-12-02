import React from 'react';
import { X, Printer, Download, CheckCircle, Clock } from 'lucide-react';
import { Invoice } from '@/src/types';
import { useBrand } from '@/src/context/BrandContext';
import { BrandLogo } from '@/src/components/common/BrandLogo';
import { formatMoney, formatDate } from '@/src/utils/formatters';

interface InvoicePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
}

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({
  isOpen,
  onClose,
  invoice
}) => {
  const brand = useBrand();

  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto print:p-0 print:bg-white">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 print:m-0 print:border-none print:shadow-none print:rounded-none">
        {/* Header Actions (hidden in print) */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              Factura Comercial #{invoice.invoiceNumber}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              invoice.status === 'PAGADA'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
            }`}>
              {invoice.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              style={{ backgroundColor: brand.primaryColor }}
              className="px-4 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-2 shadow-xs hover:brightness-110 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div className="p-8 sm:p-10 space-y-8 print:p-6 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900">
          {/* Top Brand Banner */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="space-y-3">
              <BrandLogo
                variant="horizontal"
                size="lg"
                theme="light"
                logoUrl={brand.logoUrl}
                companyName={brand.companyName}
                tagline={brand.tagline}
                primaryColor={brand.primaryColor}
                secondaryColor={brand.secondaryColor}
              />
              <div className="text-xs text-slate-500 space-y-0.5 pt-1">
                <p><strong>NIT:</strong> {brand.settings.nit || '901.458.789-2'}</p>
                <p><strong>Dirección:</strong> {brand.settings.address || 'Calle 100 # 19-61, Oficina 502'}</p>
                <p><strong>Ciudad:</strong> {brand.settings.city || 'Bogotá D.C., Colombia'}</p>
                <p><strong>Contacto:</strong> {brand.settings.phone || brand.settings.whatsapp || '+57 310 456 7890'} | {brand.settings.email || 'contacto@dhpublicidad.com'}</p>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1 sm:self-center">
              <span
                className="inline-block text-xs font-black uppercase tracking-widest px-3 py-1 rounded-lg text-white"
                style={{ backgroundColor: brand.primaryColor }}
              >
                FACTURA DE VENTA
              </span>
              <h2 className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
                {invoice.invoiceNumber}
              </h2>
              <p className="text-xs text-slate-500">
                Fecha de Emisión: <strong>{formatDate(invoice.date)}</strong>
              </p>
              <p className="text-xs text-slate-500">
                Fecha de Vencimiento: <strong>{formatDate(invoice.dueDate)}</strong>
              </p>
            </div>
          </div>

          {/* Client & Project Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-xs">
            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Facturado a (Cliente):
              </span>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {invoice.clientName || 'Cliente General'}
              </p>
              {invoice.clientId && (
                <p className="text-slate-500 mt-0.5">ID Cliente: {invoice.clientId}</p>
              )}
            </div>

            <div>
              <span className="font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Proyecto / Concepto:
              </span>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {invoice.projectName || 'Servicios Profesionales de Publicidad'}
              </p>
              {invoice.observations && (
                <p className="text-slate-500 mt-1 italic">
                  &ldquo;{invoice.observations}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Items breakdown or summary row */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr
                  className="text-white font-bold uppercase tracking-wider"
                  style={{ backgroundColor: brand.primaryColor }}
                >
                  <th className="py-2.5 px-4">Descripción del Servicio / Producto</th>
                  <th className="py-2.5 px-4 text-center">Cant.</th>
                  <th className="py-2.5 px-4 text-right">Precio Unitario</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoice.items && invoice.items.length > 0 ? (
                  invoice.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-medium">
                        {item.description || item.productName || 'Ítem de facturación'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{item.quantity}</td>
                      <td className="py-3 px-4 text-right font-mono">{formatMoney(item.unitPrice)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold">{formatMoney(item.total)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-4 px-4 font-medium">
                      Desarrollo y entrega de servicios de publicidad gráfica y producción: {invoice.projectName || 'Proyecto'}
                    </td>
                    <td className="py-4 px-4 text-center font-mono">1</td>
                    <td className="py-4 px-4 text-right font-mono">{formatMoney(invoice.value)}</td>
                    <td className="py-4 px-4 text-right font-mono font-bold">{formatMoney(invoice.value)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-4">
            <div className="text-xs text-slate-500 max-w-sm space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">Términos y Condiciones:</p>
              <p>Pago dentro del plazo estipulado. Esta factura constituye título valor según la legislación comercial vigente.</p>
              <p>Emitido electrónicamente con la identidad corporativa de <strong>{brand.companyName}</strong>.</p>
            </div>

            <div className="w-full sm:w-72 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <span>Subtotal:</span>
                <span className="font-mono font-semibold">{formatMoney(invoice.value)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-emerald-600 dark:text-emerald-400">
                <span>Total Abonado / Pagado:</span>
                <span className="font-mono font-semibold">{formatMoney(invoice.totalPaid || 0)}</span>
              </div>
              <div className="flex justify-between py-2 border-t-2 border-slate-900 dark:border-white font-bold text-sm text-slate-900 dark:text-white">
                <span>Saldo Pendiente:</span>
                <span className="font-mono text-base" style={{ color: invoice.balance > 0 ? brand.primaryColor : '#10B981' }}>
                  {formatMoney(invoice.balance)}
                </span>
              </div>
            </div>
          </div>

          {/* Co-Branding Footer */}
          <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2 text-[10px] text-slate-400">
            <img src="/logo.png" alt="NOVA" className="w-3.5 h-3.5 object-contain opacity-80" />
            <span>
              Documento generado con <strong className="text-slate-600 dark:text-slate-300">NOVA BUSINESS SUITE</strong> · novasuite.com.co
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
