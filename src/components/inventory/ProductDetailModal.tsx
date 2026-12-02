import React, { useMemo, useState } from 'react';
import { 
  X, 
  Package, 
  Barcode, 
  MapPin, 
  Layers, 
  DollarSign, 
  Calendar, 
  Clock, 
  AlertTriangle,
  History,
  TrendingDown,
  TrendingUp,
  FolderKanban,
  Paperclip
} from 'lucide-react';
import { InventoryProduct, InventoryMovement } from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';

interface ProductDetailModalProps {
  product: InventoryProduct | null;
  movements: InventoryMovement[];
  onClose: () => void;
  onEdit: (product: InventoryProduct) => void;
  onAddMovement: (product: InventoryProduct) => void;
  onConsumeProject: (product: InventoryProduct) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  movements,
  onClose,
  onEdit,
  onAddMovement,
  onConsumeProject
}) => {
  const [viewerMovement, setViewerMovement] = useState<InventoryMovement | null>(null);

  // Filter movements for this product
  const productMovements = useMemo(() => {
    if (!product) return [];
    return movements
      .filter(m => m.productId === product.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [movements, product]);

  if (!product) return null;

  const isLowStock = product.currentStock > 0 && product.currentStock <= product.minStock;
  const isOutOfStock = product.currentStock <= 0;
  const totalValue = product.currentStock * (product.averageCost || product.purchasePrice);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-3xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {product.name}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-800">
                  {product.sku}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  product.status === 'ACTIVO'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                }`}>
                  {product.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {product.categoryName || 'General'} · {product.type.replace('_', ' ')} · {product.unit}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Key Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`p-3 rounded-xl border ${
              isOutOfStock 
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800'
                : isLowStock
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
            }`}>
              <span className="text-[10px] font-bold uppercase text-slate-500">Stock Actual</span>
              <p className={`text-lg font-black mt-0.5 ${
                isOutOfStock ? 'text-rose-600' : isLowStock ? 'text-amber-600' : 'text-emerald-600'
              }`}>
                {product.currentStock} <span className="text-xs font-semibold">{product.unit}</span>
              </p>
              <span className="text-[10px] text-slate-500">Mínimo: {product.minStock} {product.unit}</span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <span className="text-[10px] font-bold uppercase text-slate-500">Costo Promedio (CPP)</span>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5 font-mono">
                ${(product.averageCost || product.purchasePrice).toLocaleString('es-CO')}
              </p>
              <span className="text-[10px] text-slate-500">Última compra: ${(product.purchasePrice).toLocaleString('es-CO')}</span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <span className="text-[10px] font-bold uppercase text-slate-500">Precio de Venta</span>
              <p className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5 font-mono">
                ${(product.salePrice).toLocaleString('es-CO')}
              </p>
              <span className="text-[10px] text-slate-500">
                Margen: {product.salePrice > 0 ? Math.round(((product.salePrice - (product.averageCost || product.purchasePrice)) / product.salePrice) * 100) : 0}%
              </span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
              <span className="text-[10px] font-bold uppercase text-slate-500">Valor en Inventario</span>
              <p className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono">
                ${totalValue.toLocaleString('es-CO')}
              </p>
              <span className="text-[10px] text-slate-500">{product.warehouseName || 'Bodega Principal'}</span>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={() => onConsumeProject(product)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold border border-indigo-200 dark:border-indigo-800 transition-colors"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Consumir a Proyecto</span>
            </button>
            <button
              onClick={() => onAddMovement(product)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-semibold transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Registrar Ajuste / Entrada</span>
            </button>
            <button
              onClick={() => onEdit(product)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold border border-blue-200 dark:border-blue-800 transition-colors"
            >
              <span>Editar Datos</span>
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Descripción y Notas Técnicas
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {product.description}
              </p>
            </div>
          )}

          {/* Kardex Movements History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                Historial Kardex de este Producto ({productMovements.length})
              </h3>
              <span className="text-[11px] text-slate-400">Orden cronológico</span>
            </div>

            {productMovements.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No hay movimientos registrados para este producto todavía.
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-bold">
                      <th className="py-2.5 px-3">Fecha</th>
                      <th className="py-2.5 px-3">Tipo / Motivo</th>
                      <th className="py-2.5 px-3 text-center">Cantidad</th>
                      <th className="py-2.5 px-3 text-right">Costo Unitario</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-center">Saldo</th>
                      <th className="py-2.5 px-3">Responsable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {productMovements.map(mov => {
                      const isEntry = ['ENTRADA_COMPRA', 'DEVOLUCION_CLIENTE', 'AJUSTE_POSITIVO'].includes(mov.type);
                      return (
                        <tr key={mov.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {mov.date || mov.createdAt.split('T')[0]}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`inline-block font-bold text-[10px] px-1.5 py-0.5 rounded-sm ${
                                isEntry ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400'
                              }`}>
                                {mov.type.replace('_', ' ')}
                              </span>
                              {mov.attachmentUrl && (
                                <button
                                  type="button"
                                  onClick={() => setViewerMovement(mov)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                                  title={`Ver factura adjunta: ${mov.attachmentName || 'Documento'}`}
                                >
                                  <Paperclip className="w-2.5 h-2.5" />
                                  <span>
                                    {mov.attachmentType === 'application/pdf' || mov.attachmentName?.toLowerCase().endsWith('.pdf')
                                      ? 'PDF'
                                      : 'JPEG'}
                                  </span>
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate max-w-xs mt-0.5">{mov.reason}</p>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono">
                            <span className={isEntry ? 'text-emerald-600' : 'text-rose-600'}>
                              {isEntry ? `+${mov.quantity}` : `-${mov.quantity}`}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                            ${mov.unitCost.toLocaleString('es-CO')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                            ${mov.totalCost.toLocaleString('es-CO')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                            {mov.newStock}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-500 truncate">
                            {mov.userName || 'Admin'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-800/40">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>

      <AttachmentViewerModal
        isOpen={Boolean(viewerMovement?.attachmentUrl)}
        onClose={() => setViewerMovement(null)}
        attachmentUrl={viewerMovement?.attachmentUrl}
        attachmentName={viewerMovement?.attachmentName}
        attachmentType={viewerMovement?.attachmentType}
        attachmentSize={viewerMovement?.attachmentSize}
        title={`Factura de Movimiento (${product.name})`}
      />
    </div>
  );
};
