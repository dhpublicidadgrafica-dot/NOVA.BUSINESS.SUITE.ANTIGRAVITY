import React, { useState } from 'react';
import { Building2, Plus, ArrowLeftRight, CheckCircle2, Lock, MapPin, AlertCircle } from 'lucide-react';
import { InventoryWarehouse, InventoryProduct, InventoryPlanPermissions } from '@/src/types';
import { createWarehouse, registerMovement } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface WarehousesTabProps {
  warehouses: InventoryWarehouse[];
  products: InventoryProduct[];
  permissions: InventoryPlanPermissions;
  companyId?: string;
  userName?: string;
}

export const WarehousesTab: React.FC<WarehousesTabProps> = ({
  warehouses,
  products,
  permissions,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // New warehouse form
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Transfer form
  const [transferProductId, setTransferProductId] = useState(products[0]?.id || '');
  const [fromWarehouseId, setFromWarehouseId] = useState(warehouses[0]?.id || '');
  const [toWarehouseId, setToWarehouseId] = useState(warehouses[1]?.id || warehouses[0]?.id || '');
  const [transferQty, setTransferQty] = useState(1);
  const [transferReason, setTransferReason] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);

  const canAddMoreWarehouses = warehouses.length < permissions.maxWarehouses;

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    setSubmitting(true);
    try {
      await createWarehouse({
        code: code.trim(),
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        isDefault: false,
        active: true
      }, companyId);

      addToast('Bodega creada con éxito', 'success');
      setIsModalOpen(false);
      setCode('');
      setName('');
      setAddress('');
      setCity('');
    } catch (err: any) {
      addToast('Error al crear bodega', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);

    if (fromWarehouseId === toWarehouseId) {
      setTransferError('La bodega de origen y destino no pueden ser la misma');
      return;
    }

    const prod = products.find(p => p.id === transferProductId);
    if (!prod) return;

    if (transferQty <= 0) {
      setTransferError('La cantidad debe ser mayor a 0');
      return;
    }

    setTransferring(true);
    try {
      const fromWh = warehouses.find(w => w.id === fromWarehouseId);
      const toWh = warehouses.find(w => w.id === toWarehouseId);

      const res = await registerMovement({
        productId: prod.id,
        type: 'TRANSFERENCIA_BODEGA',
        quantity: transferQty,
        reason: `Transferencia de ${fromWh?.name} a ${toWh?.name}. Motivo: ${transferReason || 'Reubicación de stock'}`,
        originWarehouseId: fromWarehouseId,
        destinationWarehouseId: toWarehouseId,
        idempotencyKey: `trf-${prod.id}-${Date.now()}`
      }, userName, companyId);

      if (!res.success) {
        setTransferError(res.error || 'Error al procesar transferencia');
        setTransferring(false);
        return;
      }

      addToast(`Transferencia de ${transferQty} ${prod.unit} realizada con éxito hacia ${toWh?.name}`, 'success');
      setIsTransferModalOpen(false);
      setTransferQty(1);
      setTransferReason('');
    } catch (err: any) {
      setTransferError(err.message || 'Error inesperado');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            Bodegas y Ubicaciones de Almacenamiento ({warehouses.length})
          </h2>
          <p className="text-xs text-slate-500">
            Control de puntos de stock, talleres y transferencias entre ubicaciones
          </p>
        </div>

        <div className="flex items-center gap-2">
          {permissions.allowWarehouseTransfers && warehouses.length > 1 && (
            <button
              onClick={() => setIsTransferModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold border border-indigo-200 dark:border-indigo-800 transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>Transferir Stock</span>
            </button>
          )}

          {canAddMoreWarehouses ? (
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs shadow-blue-500/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Bodega</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800">
              <Lock className="w-3.5 h-3.5" /> Límite de bodegas alcanzado ({permissions.maxWarehouses})
            </span>
          )}
        </div>
      </div>

      {/* Plan feature note if limited */}
      {!permissions.allowMultiWarehouse && (
        <div className="p-4 bg-slate-100 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              Tu plan actual incluye <strong>1 bodega principal</strong>. Para gestionar múltiples bodegas sucursales y transferencias entre sedes, actualiza a <strong>NOVA Enterprise</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Warehouses Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {warehouses.map(wh => {
          const warehouseProducts = products.filter(p => p.warehouseId === wh.id);
          const totalUnitsInWh = warehouseProducts.reduce((acc, p) => acc + p.currentStock, 0);

          return (
            <div 
              key={wh.id}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-200 dark:border-blue-900">
                      {wh.code}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {wh.name}
                      </h3>
                      <span className="text-[10px] text-slate-400 font-mono">Código: {wh.code}</span>
                    </div>
                  </div>

                  {wh.isDefault && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      Predeterminada
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400 mt-2">
                  {wh.address && (
                    <p className="flex items-center gap-1.5 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{wh.address} {wh.city ? `· ${wh.city}` : ''}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  {warehouseProducts.length} referencias asignadas
                </span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">
                  {totalUnitsInWh.toLocaleString('es-CO')} unidades
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Nueva Bodega */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Nueva Bodega o Ubicación de Almacenamiento
            </h3>

            <form onSubmit={handleCreateWarehouse} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Código de Identificación (SKU/Ref) *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  placeholder="ej. BOD-02 o TALLER-NORTE"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Bodega *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="ej. Bodega Norte - Punto de Venta"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Dirección Física (Opcional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="ej. Cra 15 # 85-30"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ciudad
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  placeholder="ej. Bogotá"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs disabled:opacity-50"
                >
                  {submitting ? 'Creando...' : 'Crear Bodega'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Transferencia entre Bodegas */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
              Transferencia entre Bodegas
            </h3>

            {transferError && (
              <div className="mb-3 p-2.5 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-lg text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Producto a Transferir *
                </label>
                <select
                  value={transferProductId}
                  onChange={e => setTransferProductId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku}) — Stock: {p.currentStock} {p.unit}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Bodega Origen *
                  </label>
                  <select
                    value={fromWarehouseId}
                    onChange={e => setFromWarehouseId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Bodega Destino *
                  </label>
                  <select
                    value={toWarehouseId}
                    onChange={e => setToWarehouseId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Cantidad a Transferir *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={transferQty}
                  onChange={e => setTransferQty(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Motivo de la Transferencia
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={e => setTransferReason(e.target.value)}
                  placeholder="ej. Abastecimiento de insumos para punto de venta"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={transferring}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs disabled:opacity-50"
                >
                  {transferring ? 'Transfiriendo...' : 'Confirmar Transferencia'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
