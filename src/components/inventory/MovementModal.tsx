import React, { useState, useEffect } from 'react';
import { X, RefreshCw, AlertCircle, ArrowDownLeft, ArrowUpRight, Plus, Minus, Info } from 'lucide-react';
import { 
  InventoryProduct, 
  InventoryMovementType, 
  InventoryWarehouse 
} from '@/src/types';
import { registerMovement } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';
import { AttachmentUploader } from '@/src/components/common/AttachmentUploader';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { ProcessedAttachment } from '@/src/utils/fileAttachmentUtils';

interface MovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: InventoryProduct[];
  warehouses: InventoryWarehouse[];
  initialProduct?: InventoryProduct | null;
  onSaved: () => void;
  companyId?: string;
  userName?: string;
}

const MOVEMENT_TYPES: { type: InventoryMovementType; label: string; desc: string; isEntry: boolean }[] = [
  { type: 'ENTRADA_COMPRA', label: 'Entrada por Compra', desc: 'Ingreso directo de mercancía comprada', isEntry: true },
  { type: 'SALIDA_VENTA', label: 'Salida por Venta Directa', desc: 'Despacho de artículos vendidos', isEntry: false },
  { type: 'AJUSTE_POSITIVO', label: 'Ajuste de Inventario (+)', desc: 'Corrección de conteo físico hacia arriba', isEntry: true },
  { type: 'AJUSTE_NEGATIVO', label: 'Ajuste de Inventario (-)', desc: 'Merma, daño o corrección de conteo hacia abajo', isEntry: false },
  { type: 'DEVOLUCION_CLIENTE', label: 'Devolución de Cliente', desc: 'Retorno de producto comercializado', isEntry: true },
  { type: 'DEVOLUCION_PROVEEDOR', label: 'Devolución a Proveedor', desc: 'Retorno de material defectuoso al proveedor', isEntry: false }
];

export const MovementModal: React.FC<MovementModalProps> = ({
  isOpen,
  onClose,
  products,
  warehouses,
  initialProduct,
  onSaved,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [productId, setProductId] = useState(initialProduct?.id || products[0]?.id || '');
  const [movementType, setMovementType] = useState<InventoryMovementType>('ENTRADA_COMPRA');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitCost, setUnitCost] = useState<number>(initialProduct?.averageCost || 0);
  const [reason, setReason] = useState('');
  const [documentRef, setDocumentRef] = useState('');
  const [attachment, setAttachment] = useState<ProcessedAttachment | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const targetProduct = initialProduct || products[0] || null;
      setProductId(targetProduct?.id || '');
      setUnitCost(targetProduct?.averageCost || targetProduct?.purchasePrice || 0);
      setMovementType('ENTRADA_COMPRA');
      setQuantity(1);
      setReason('');
      setDocumentRef('');
      setAttachment(null);
      setIsViewerOpen(false);
      setFormError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialProduct]);

  useEffect(() => {
    if (isOpen && !productId && products.length > 0) {
      const first = initialProduct || products[0];
      setProductId(first.id);
      setUnitCost(first.averageCost || first.purchasePrice || 0);
    }
  }, [isOpen, productId, products, initialProduct]);

  const selectedProduct = products.find(p => p.id === productId);

  // Update unitCost default when product changes
  const handleProductChange = (id: string) => {
    setProductId(id);
    const p = products.find(prod => prod.id === id);
    if (p) {
      setUnitCost(p.averageCost || p.purchasePrice);
    }
  };

  if (!isOpen) return null;

  const currentTypeMeta = MOVEMENT_TYPES.find(m => m.type === movementType);
  const isIncoming = currentTypeMeta?.isEntry ?? false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedProduct) {
      setFormError('Seleccione un producto');
      return;
    }

    if (quantity <= 0) {
      setFormError('La cantidad debe ser mayor a 0');
      return;
    }

    if (!isIncoming && selectedProduct.currentStock < quantity) {
      setFormError(`Stock insuficiente. El producto cuenta con ${selectedProduct.currentStock} ${selectedProduct.unit} disponibles.`);
      return;
    }

    if (!reason.trim()) {
      setFormError('Debe ingresar un motivo para registrar el movimiento');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerMovement({
        productId: selectedProduct.id,
        type: movementType,
        quantity: Number(quantity),
        unitCost: isIncoming ? Number(unitCost) : selectedProduct.averageCost,
        reason: reason.trim(),
        documentRef: documentRef.trim() || undefined,
        attachmentUrl: attachment?.dataUrl,
        attachmentName: attachment?.name,
        attachmentType: attachment?.type,
        attachmentSize: attachment?.size,
        idempotencyKey: `manual-mov-${selectedProduct.id}-${Date.now()}`
      }, userName, companyId);

      if (!res.success) {
        setFormError(res.error || 'Error al procesar el movimiento');
        setSubmitting(false);
        return;
      }

      addToast('Movimiento de inventario registrado con éxito en el Kardex', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Error inesperado');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              isIncoming ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400'
            }`}>
              {isIncoming ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Registrar Movimiento de Inventario
              </h3>
              <p className="text-xs text-slate-500">
                Afecta directamente el saldo y registra trazabilidad en Kardex
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          {/* Movement Type */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tipo de Movimiento *
            </label>
            <select
              value={movementType}
              onChange={e => setMovementType(e.target.value as InventoryMovementType)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              {MOVEMENT_TYPES.map(m => (
                <option key={m.type} value={m.type}>
                  {m.isEntry ? '▲ ' : '▼ '} {m.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">{currentTypeMeta?.desc}</p>
          </div>

          {/* Product Select */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Producto *
            </label>
            <select
              value={productId}
              onChange={e => handleProductChange(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (SKU: {p.sku}) — Stock actual: {p.currentStock} {p.unit}
                </option>
              ))}
            </select>
            {selectedProduct && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-md">
                <span>Saldo disponible: <strong className="text-slate-900 dark:text-white">{selectedProduct.currentStock} {selectedProduct.unit}</strong></span>
                <span>Costo promedio actual: <strong className="text-slate-900 dark:text-white">${(selectedProduct.averageCost || selectedProduct.purchasePrice).toLocaleString('es-CO')}</strong></span>
              </div>
            )}
          </div>

          {/* Quantity & Unit Cost */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Cantidad a {isIncoming ? 'Ingresar' : 'Retirar'} *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold outline-hidden focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-[10px] text-slate-400">En {selectedProduct?.unit || 'unidades'}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isIncoming ? 'Costo Unitario de Entrada ($)' : 'Costo Unitario Aplicado ($)'}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                disabled={!isIncoming}
                value={isIncoming ? unitCost : (selectedProduct?.averageCost || 0)}
                onChange={e => setUnitCost(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono outline-hidden disabled:bg-slate-100 dark:disabled:bg-slate-800/50 text-right"
              />
              <span className="text-[10px] text-slate-400">
                {isIncoming ? 'Actualizará el CPP' : 'Fijado por costo promedio'}
              </span>
            </div>
          </div>

          {/* Document Ref & Invoice Attachment */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Documento de Soporte (Opcional)
            </label>
            <input
              type="text"
              value={documentRef}
              onChange={e => setDocumentRef(e.target.value)}
              placeholder="ej. Factura Compra #1145, Acta de Inventario, etc."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <AttachmentUploader
            label="Factura o Soporte Adjunto (PDF o JPEG - Opcional)"
            helperText="Formatos permitidos: PDF o imágenes JPEG/JPG/PNG. Máximo 1.5 MB."
            attachmentUrl={attachment?.dataUrl}
            attachmentName={attachment?.name}
            attachmentType={attachment?.type}
            attachmentSize={attachment?.size}
            onAttachmentChange={setAttachment}
            onViewAttachment={() => setIsViewerOpen(true)}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Motivo / Observaciones del Movimiento *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Detalla la razón por la cual se efectúa este ajuste o movimiento..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Total Preview */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500">Valor total del movimiento:</span>
            <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
              ${(quantity * (isIncoming ? unitCost : (selectedProduct?.averageCost || 0))).toLocaleString('es-CO')}
            </span>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg shadow-sm transition-colors disabled:opacity-50 ${
                isIncoming ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submitting ? 'Procesando...' : isIncoming ? 'Confirmar Entrada' : 'Confirmar Salida'}
            </button>
          </div>
        </form>
      </div>

      <AttachmentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        attachmentUrl={attachment?.dataUrl}
        attachmentName={attachment?.name}
        attachmentType={attachment?.type}
        attachmentSize={attachment?.size}
        title="Factura Adjunta al Movimiento"
      />
    </div>
  );
};
