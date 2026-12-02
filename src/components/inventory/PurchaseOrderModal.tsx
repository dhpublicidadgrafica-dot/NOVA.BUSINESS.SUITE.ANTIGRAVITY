import React, { useState } from 'react';
import { X, ShoppingCart, Plus, Trash2, Building, AlertCircle, DollarSign } from 'lucide-react';
import { 
  InventorySupplier, 
  InventoryProduct, 
  InventoryWarehouse, 
  ProductUnit 
} from '@/src/types';
import { createPurchaseOrder } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: InventorySupplier[];
  products: InventoryProduct[];
  warehouses: InventoryWarehouse[];
  onSaved: () => void;
  companyId?: string;
  userName?: string;
}

interface OrderItemRow {
  productId: string;
  quantity: number;
  unitCost: number;
  taxRate: number; // e.g. 19 or 0
}

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  suppliers,
  products,
  warehouses,
  onSaved,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || '');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [items, setItems] = useState<OrderItemRow[]>([
    {
      productId: products[0]?.id || '',
      quantity: 5,
      unitCost: products[0]?.purchasePrice || 0,
      taxRate: 19
    }
  ]);

  if (!isOpen) return null;

  const handleAddItem = () => {
    const firstProd = products[0];
    setItems([
      ...items,
      {
        productId: firstProd?.id || '',
        quantity: 1,
        unitCost: firstProd?.purchasePrice || 0,
        taxRate: 19
      }
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof OrderItemRow, value: any) => {
    const next = [...items];
    next[index] = { ...next[index], [field]: value };

    // If product changed, update default unitCost
    if (field === 'productId') {
      const prod = products.find(p => p.id === value);
      if (prod) {
        next[index].unitCost = prod.purchasePrice || prod.averageCost || 0;
      }
    }
    setItems(next);
  };

  // Calculations
  const calculatedItems = items.map(item => {
    const prod = products.find(p => p.id === item.productId);
    const subtotal = item.quantity * item.unitCost;
    const tax = Math.round(subtotal * (item.taxRate / 100));
    const total = subtotal + tax;
    return { ...item, prod, subtotal, tax, total };
  });

  const totalSubtotal = calculatedItems.reduce((acc, i) => acc + i.subtotal, 0);
  const totalTax = calculatedItems.reduce((acc, i) => acc + i.tax, 0);
  const grandTotal = totalSubtotal + totalTax;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!supplierId) {
      setFormError('Seleccione un proveedor para la orden');
      return;
    }

    if (items.length === 0) {
      setFormError('Debe incluir al menos un producto');
      return;
    }

    const supplier = suppliers.find(s => s.id === supplierId);
    const warehouse = warehouses.find(w => w.id === warehouseId);

    setSubmitting(true);
    try {
      await createPurchaseOrder({
        supplierId,
        supplierName: supplier?.name || 'Proveedor General',
        warehouseId,
        warehouseName: warehouse?.name || 'Bodega Principal',
        expectedDeliveryDate: expectedDate || undefined,
        notes: notes.trim() || undefined,
        items: calculatedItems.map(i => ({
          productId: i.productId,
          productName: i.prod?.name || 'Producto',
          sku: i.prod?.sku || 'SKU',
          unit: i.prod?.unit || 'Unidad',
          quantity: Number(i.quantity),
          unitCost: Number(i.unitCost),
          taxRate: Number(i.taxRate)
        }))
      }, userName, companyId);

      addToast('Orden de compra generada con éxito (Pendiente de recepción)', 'success');
      onSaved();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Error al generar orden de compra');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Nueva Orden de Compra a Proveedor
              </h3>
              <p className="text-xs text-slate-500">
                El stock no se incrementará hasta que la recepción sea confirmada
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Proveedor *
              </label>
              <select
                required
                value={supplierId}
                onChange={e => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.taxId || 'Sin NIT'})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Bodega de Recepción Destino *
              </label>
              <select
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Fecha Estimada de Entrega
              </label>
              <input
                type="date"
                value={expectedDate}
                onChange={e => setExpectedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Items Section */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Artículos Solicitados ({items.length})
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir Producto</span>
              </button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-bold">
                    <th className="py-2 px-3">Producto</th>
                    <th className="py-2 px-3 w-24 text-center">Cantidad</th>
                    <th className="py-2 px-3 w-32 text-right">Costo Unitario ($)</th>
                    <th className="py-2 px-3 w-20 text-center">IVA %</th>
                    <th className="py-2 px-3 w-32 text-right">Total Ítem</th>
                    <th className="py-2 px-2 w-10 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {calculatedItems.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2 px-3">
                        <select
                          value={item.productId}
                          onChange={e => handleItemChange(idx, 'productId', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        >
                          {products.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="1"
                          required
                          value={item.quantity}
                          onChange={e => handleItemChange(idx, 'quantity', Number(e.target.value))}
                          className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono font-bold"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0"
                          step="100"
                          required
                          value={item.unitCost}
                          onChange={e => handleItemChange(idx, 'unitCost', Number(e.target.value))}
                          className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-right font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={item.taxRate}
                          onChange={e => handleItemChange(idx, 'taxRate', Number(e.target.value))}
                          className="w-full px-1.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono"
                        >
                          <option value="0">0%</option>
                          <option value="5">5%</option>
                          <option value="19">19%</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ${item.total.toLocaleString('es-CO')}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          disabled={items.length <= 1}
                          className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes and Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Observaciones / Condiciones de Compra
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Plazo acordado, número de cotización proveedor, etc..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal Mercancía:</span>
                <span className="font-mono font-semibold">${totalSubtotal.toLocaleString('es-CO')}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Impuestos (IVA):</span>
                <span className="font-mono font-semibold">${totalTax.toLocaleString('es-CO')}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>Total Orden:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  ${grandTotal.toLocaleString('es-CO')}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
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
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Emitiendo...' : 'Emitir Orden de Compra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
