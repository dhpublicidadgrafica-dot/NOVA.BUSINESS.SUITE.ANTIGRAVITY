import React, { useState } from 'react';
import { 
  ShoppingCart, 
  Plus, 
  PackageCheck, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Calendar,
  Building,
  FileText
} from 'lucide-react';
import { PurchaseOrder, InventorySupplier, InventoryProduct, InventoryWarehouse } from '@/src/types';
import { PurchaseOrderModal } from './PurchaseOrderModal';
import { GoodsReceiptModal } from './GoodsReceiptModal';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';

interface PurchasesTabProps {
  purchases: PurchaseOrder[];
  suppliers: InventorySupplier[];
  products: InventoryProduct[];
  warehouses: InventoryWarehouse[];
  onRefresh: () => void;
  companyId?: string;
  userName?: string;
}

export const PurchasesTab: React.FC<PurchasesTabProps> = ({
  purchases,
  suppliers,
  products,
  warehouses,
  onRefresh,
  companyId,
  userName = 'Administrador'
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [orderToReceive, setOrderToReceive] = useState<PurchaseOrder | null>(null);

  const filteredPurchases = purchases.filter(p => {
    const q = search.toLowerCase().trim();
    const matchesSearch = !q || 
      p.orderNumber.toLowerCase().includes(q) || 
      p.supplierName.toLowerCase().includes(q) || 
      (p.notes && p.notes.toLowerCase().includes(q));

    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-emerald-600" />
              Órdenes de Compra a Proveedores ({purchases.length})
            </h2>
            <p className="text-xs text-slate-500">
              Control de pedidos, recepción de inventario y costeo de adquisición
            </p>
          </div>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs shadow-emerald-500/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Orden de Compra</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por número de orden o proveedor..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todos los Estados</option>
            <option value="PENDIENTE">PENDIENTE</option>
            <option value="PARCIALMENTE_RECIBIDO">PARCIALMENTE RECIBIDO</option>
            <option value="RECIBIDO">RECIBIDO (COMPLETO)</option>
            <option value="CANCELADO">CANCELADO</option>
          </select>
        </div>
      </div>

      {/* Orders List */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredPurchases.length === 0 ? (
          <div className="py-16 text-center text-slate-400 p-4">
            <ShoppingCart className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No hay órdenes de compra registradas
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Emite una orden de compra cuando necesites reabastecer productos o materias primas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Orden #</th>
                  <th className="py-3 px-3">Proveedor</th>
                  <th className="py-3 px-3">Fecha Emisión</th>
                  <th className="py-3 px-3">Ítems & Cantidades</th>
                  <th className="py-3 px-3 text-right">Total ($)</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-4 text-center">Recepción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPurchases.map(order => {
                  const totalRequested = order.items.reduce((acc, i) => acc + i.quantity, 0);
                  const totalReceived = order.items.reduce((acc, i) => acc + i.receivedQuantity, 0);
                  const canReceive = order.status === 'PENDIENTE' || order.status === 'PARCIALMENTE_RECIBIDO';

                  return (
                    <tr key={order.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 text-xs">
                          {order.orderNumber}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {order.warehouseName || 'Bodega Principal'}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{order.supplierName}</p>
                        <span className="text-[10px] text-slate-500">Por {order.createdBy}</span>
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {order.date}
                        {order.expectedDeliveryDate && (
                          <span className="block text-[10px] text-amber-600 dark:text-amber-400">
                            Entr: {order.expectedDeliveryDate}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <p className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-xs">
                          {order.items.length} {order.items.length === 1 ? 'producto' : 'productos'}
                        </p>
                        <span className="text-[10px] text-slate-500">
                          Recibido: <strong className="text-emerald-600">{totalReceived}</strong> de {totalRequested} uds
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ${order.total.toLocaleString('es-CO')}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          order.status === 'RECIBIDO'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                            : order.status === 'PARCIALMENTE_RECIBIDO'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400'
                            : order.status === 'CANCELADO'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                        }`}>
                          {order.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        {canReceive ? (
                          <button
                            onClick={() => setOrderToReceive(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors shadow-xs"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Recibir Mercancía</span>
                          </button>
                        ) : order.status === 'RECIBIDO' ? (
                          <span className="text-[11px] text-emerald-600 font-medium flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Completa
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Sin acciones</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear Orden */}
      <PurchaseOrderModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        suppliers={suppliers}
        products={products}
        warehouses={warehouses}
        onSaved={onRefresh}
        companyId={companyId}
        userName={userName}
      />

      {/* Modal Recibir Mercancía */}
      <GoodsReceiptModal
        order={orderToReceive}
        onClose={() => setOrderToReceive(null)}
        onReceiptCompleted={onRefresh}
        companyId={companyId}
        userName={userName}
      />
    </div>
  );
};
