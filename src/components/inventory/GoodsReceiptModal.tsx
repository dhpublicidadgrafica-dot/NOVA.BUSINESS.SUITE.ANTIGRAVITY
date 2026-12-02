import React, { useState } from 'react';
import { X, CheckCircle2, PackageCheck, AlertCircle, ShoppingCart } from 'lucide-react';
import { PurchaseOrder } from '@/src/types';
import { receivePurchaseItems } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface GoodsReceiptModalProps {
  order: PurchaseOrder | null;
  onClose: () => void;
  onReceiptCompleted: () => void;
  companyId?: string;
  userName?: string;
}

export const GoodsReceiptModal: React.FC<GoodsReceiptModalProps> = ({
  order,
  onClose,
  onReceiptCompleted,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  if (!order) return null;

  // Initialize receipt state with remaining pending quantities
  const [receiptMap, setReceiptMap] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    order.items.forEach(item => {
      const pending = Math.max(item.quantity - item.receivedQuantity, 0);
      map[item.productId] = pending; // Default to receiving all pending
    });
    return map;
  });

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleQtyChange = (productId: string, val: number, maxPending: number) => {
    const safeVal = Math.min(Math.max(val, 0), maxPending);
    setReceiptMap(prev => ({ ...prev, [productId]: safeVal }));
  };

  const totalReceivingNow = Object.values(receiptMap).reduce((acc, qty) => acc + qty, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (totalReceivingNow <= 0) {
      setFormError('Debe ingresar al menos una unidad para recibir en inventario');
      return;
    }

    setSubmitting(true);
    try {
      const receiptItems = order.items.map(item => ({
        productId: item.productId,
        receivedNowQty: receiptMap[item.productId] || 0,
        unitCost: item.unitCost
      }));

      const res = await receivePurchaseItems(order.id, receiptItems, userName, companyId);
      if (!res.success) {
        setFormError(res.error || 'Error al procesar la recepción');
        setSubmitting(false);
        return;
      }

      addToast(`Recepción confirmada. Se ingresaron ${totalReceivingNow} unidades al inventario y se actualizó el costo promedio.`, 'success');
      onReceiptCompleted();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Error inesperado durante la recepción');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Recepción de Mercancía · {order.orderNumber}
              </h3>
              <p className="text-xs text-slate-500">
                Proveedor: {order.supplierName} · Destino: {order.warehouseName || 'Bodega Principal'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs text-slate-600 dark:text-slate-300">
            Ingresa las cantidades físicas recibidas hoy en bodega. El stock aumentará únicamente por las cantidades marcadas y se recalculará automáticamente el Costo Promedio Ponderado (CPP).
          </div>

          {/* Table of items */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-bold">
                  <th className="py-2.5 px-3">Producto / SKU</th>
                  <th className="py-2.5 px-3 text-center">Pedido</th>
                  <th className="py-2.5 px-3 text-center">Ya Recibido</th>
                  <th className="py-2.5 px-3 text-center">Pendiente</th>
                  <th className="py-2.5 px-3 w-28 text-center bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                    Recibir Hoy *
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {order.items.map(item => {
                  const pending = Math.max(item.quantity - item.receivedQuantity, 0);
                  const isCompleted = pending === 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{item.productName}</p>
                        <span className="font-mono text-[10px] text-slate-400">{item.sku} · {item.unit}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-medium">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                        {item.receivedQuantity}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold">
                        {pending}
                      </td>
                      <td className="py-2.5 px-3 bg-blue-50/30 dark:bg-blue-950/20 text-center">
                        {isCompleted ? (
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Completo
                          </span>
                        ) : (
                          <input
                            type="number"
                            min="0"
                            max={pending}
                            value={receiptMap[item.productId] ?? pending}
                            onChange={e => handleQtyChange(item.productId, Number(e.target.value), pending)}
                            className="w-20 px-2 py-1 text-xs rounded-md border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800 text-center font-mono font-bold text-blue-600 dark:text-blue-400"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary footer */}
          <div className="flex items-center justify-between text-xs pt-2">
            <span className="text-slate-500">
              Total de unidades a incorporar en inventario:
            </span>
            <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400 font-mono">
              +{totalReceivingNow} unidades
            </span>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || totalReceivingNow <= 0}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Registrando Entrada...' : 'Confirmar Recepción de Mercancía'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
