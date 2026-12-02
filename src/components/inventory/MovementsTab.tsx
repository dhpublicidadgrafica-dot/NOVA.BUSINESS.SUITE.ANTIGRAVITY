import React, { useState, useMemo } from 'react';
import { 
  RefreshCw, 
  Search, 
  Filter, 
  ArrowDownLeft, 
  ArrowUpRight, 
  FolderKanban, 
  ShoppingCart, 
  FileText, 
  RotateCcw, 
  AlertCircle,
  Calendar,
  Layers,
  CheckCircle2,
  XCircle,
  Download,
  Paperclip
} from 'lucide-react';
import { InventoryMovement, InventoryProduct, InventoryMovementType } from '@/src/types';
import { revertMovement } from '@/src/services/inventoryService';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { useToast } from '@/src/context/ToastContext';

interface MovementsTabProps {
  movements: InventoryMovement[];
  products: InventoryProduct[];
  onOpenNewMovement: () => void;
  onOpenConsumptionModal: () => void;
  companyId?: string;
  userName?: string;
}

export const MovementsTab: React.FC<MovementsTabProps> = ({
  movements,
  products,
  onOpenNewMovement,
  onOpenConsumptionModal,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [productFilter, setProductFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>(''); // YYYY-MM
  
  // Reversal modal state
  const [movementToRevert, setMovementToRevert] = useState<InventoryMovement | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reverting, setReverting] = useState(false);

  // Attachment viewer modal state
  const [viewerMovement, setViewerMovement] = useState<InventoryMovement | null>(null);

  // Filtered movements
  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      const q = search.toLowerCase().trim();
      const matchesSearch = !q || 
        m.productName.toLowerCase().includes(q) || 
        m.sku.toLowerCase().includes(q) || 
        m.reason.toLowerCase().includes(q) || 
        (m.documentRef && m.documentRef.toLowerCase().includes(q)) ||
        (m.attachmentName && m.attachmentName.toLowerCase().includes(q)) ||
        (m.userName && m.userName.toLowerCase().includes(q));

      const matchesType = typeFilter === 'ALL' || m.type === typeFilter;
      const matchesProduct = productFilter === 'ALL' || m.productId === productFilter;
      const matchesStatus = statusFilter === 'ALL' || m.status === statusFilter;
      const matchesDate = !dateFilter || (m.date || m.createdAt).startsWith(dateFilter);

      return matchesSearch && matchesType && matchesProduct && matchesStatus && matchesDate;
    });
  }, [movements, search, typeFilter, productFilter, statusFilter, dateFilter]);

  const handleRevertSubmit = async () => {
    if (!movementToRevert) return;
    if (!reversalReason.trim()) {
      addToast('Debe ingresar un motivo obligatorio para la reversión auditada', 'error');
      return;
    }

    setReverting(true);
    try {
      const res = await revertMovement(movementToRevert.id, reversalReason.trim(), userName, companyId);
      if (!res.success) {
        addToast(res.error || 'Error al revertir el movimiento', 'error');
        setReverting(false);
        return;
      }

      addToast(`Movimiento #${movementToRevert.id} revertido con éxito mediante movimiento compensatorio`, 'success');
      setMovementToRevert(null);
      setReversalReason('');
    } catch (err: any) {
      addToast('Error inesperado al revertir', 'error');
    } finally {
      setReverting(false);
    }
  };

  const exportCSV = () => {
    const headers = ['ID', 'Fecha', 'Producto', 'SKU', 'Tipo', 'Cantidad', 'Costo Unitario', 'Costo Total', 'Saldo Anterior', 'Saldo Nuevo', 'Motivo', 'Documento Ref', 'Factura Adjunta', 'Responsable', 'Estado'];
    const rows = filteredMovements.map(m => [
      m.id,
      m.date || m.createdAt.split('T')[0],
      `"${m.productName}"`,
      m.sku,
      m.type,
      m.quantity,
      m.unitCost,
      m.totalCost,
      m.previousStock,
      m.newStock,
      `"${m.reason}"`,
      m.documentRef || '',
      `"${m.attachmentName || ''}"`,
      m.userName,
      m.status
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `kardex_inventario_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-blue-600" />
              Kardex de Movimientos de Inventario
            </h2>
            <p className="text-xs text-slate-500">
              Trazabilidad inmutable de entradas, salidas, consumos y reversiones auditadas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Kardex</span>
            </button>

            <button
              onClick={onOpenConsumptionModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-semibold border border-indigo-200 dark:border-indigo-800 transition-colors"
            >
              <FolderKanban className="w-3.5 h-3.5 text-indigo-600" />
              <span>Consumo a Proyecto</span>
            </button>

            <button
              onClick={onOpenNewMovement}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs shadow-blue-500/20 transition-colors"
            >
              <span>+ Nuevo Movimiento</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar motivo, producto, doc..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden"
            />
          </div>

          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todos los Tipos</option>
            <option value="ENTRADA_COMPRA">▲ Entrada por Compra</option>
            <option value="SALIDA_VENTA">▼ Salida por Venta</option>
            <option value="CONSUMO_PROYECTO">▼ Consumo en Proyecto</option>
            <option value="AJUSTE_POSITIVO">▲ Ajuste Positivo</option>
            <option value="AJUSTE_NEGATIVO">▼ Ajuste Negativo</option>
            <option value="DEVOLUCION_CLIENTE">▲ Devolución Cliente</option>
            <option value="DEVOLUCION_PROVEEDOR">▼ Devolución Proveedor</option>
            <option value="REVERSION_MOVIMIENTO">↺ Reversión Auditada</option>
          </select>

          <select
            value={productFilter}
            onChange={e => setProductFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden truncate"
          >
            <option value="ALL">Todos los Productos</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </select>

          <input
            type="month"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
            title="Filtrar por mes y año"
          />

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todos los Estados</option>
            <option value="CONFIRMADO">CONFIRMADO</option>
            <option value="REVERTIDO">REVERTIDO</option>
          </select>
        </div>
      </div>

      {/* Movements Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredMovements.length === 0 ? (
          <div className="py-16 text-center text-slate-400 p-4">
            <RefreshCw className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No hay movimientos que coincidan con los filtros
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3">Fecha & Hora</th>
                  <th className="py-3 px-4">Producto & SKU</th>
                  <th className="py-3 px-3">Tipo de Operación</th>
                  <th className="py-3 px-3 text-center">Cantidad</th>
                  <th className="py-3 px-3 text-right">Costo Unitario</th>
                  <th className="py-3 px-3 text-right">Valor Total</th>
                  <th className="py-3 px-3 text-center">Saldo Resultante</th>
                  <th className="py-3 px-3">Motivo / Documento</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-3 text-center">Auditoría</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMovements.map(m => {
                  const isEntry = ['ENTRADA_COMPRA', 'DEVOLUCION_CLIENTE', 'AJUSTE_POSITIVO'].includes(m.type);
                  const isReverted = m.status === 'REVERTIDO' || m.isReverted;

                  return (
                    <tr 
                      key={m.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                        isReverted ? 'opacity-60 bg-slate-50/50 dark:bg-slate-900/50' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {m.date || m.createdAt.split('T')[0]}
                        <span className="block text-[10px] text-slate-400">{m.createdAt.includes('T') ? m.createdAt.split('T')[1].slice(0, 5) : ''}</span>
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{m.productName}</p>
                        <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 font-semibold">{m.sku}</span>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 font-bold text-[10px] px-2 py-0.5 rounded-full ${
                          m.type === 'CONSUMO_PROYECTO'
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400'
                            : isEntry 
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' 
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                        }`}>
                          {isEntry ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                          <span>{m.type.replace('_', ' ')}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold">
                        <span className={isEntry ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                          {isEntry ? `+${m.quantity}` : `-${m.quantity}`}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        ${m.unitCost.toLocaleString('es-CO')}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ${m.totalCost.toLocaleString('es-CO')}
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                        <span className="text-[10px] text-slate-400">{m.previousStock} ➔ </span>
                        <span>{m.newStock}</span>
                      </td>

                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-xs">
                        <p className="truncate text-xs">{m.reason}</p>
                        <div className="flex items-center gap-1 flex-wrap mt-0.5">
                          {m.documentRef && (
                            <span className="inline-block text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded">
                              Ref: {m.documentRef}
                            </span>
                          )}
                          {m.attachmentUrl && (
                            <button
                              type="button"
                              onClick={() => setViewerMovement(m)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                              title={`Ver factura adjunta: ${m.attachmentName || 'Documento'}`}
                            >
                              <Paperclip className="w-2.5 h-2.5" />
                              <span>
                                {m.attachmentType === 'application/pdf' || m.attachmentName?.toLowerCase().endsWith('.pdf')
                                  ? 'PDF'
                                  : 'JPEG'}
                              </span>
                            </button>
                          )}
                          {m.projectName && (
                            <span className="inline-block text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.2 rounded">
                              {m.projectName}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isReverted 
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                        }`}>
                          {m.status}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {m.attachmentUrl && (
                            <button
                              type="button"
                              onClick={() => setViewerMovement(m)}
                              className="p-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-md transition-colors cursor-pointer"
                              title={`Ver factura adjunta (${m.attachmentName || 'Documento'})`}
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isReverted ? (
                            <button
                              onClick={() => {
                                setMovementToRevert(m);
                                setReversalReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md transition-colors"
                              title="Revertir este movimiento de forma compensatoria y auditada"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Revertir</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">Revertido</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>{filteredMovements.length} movimientos listados</span>
          <span>Inmutabilidad de Kardex activa</span>
        </div>
      </div>

      {/* Revert Modal Dialog */}
      {movementToRevert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Reversión Compensatoria de Movimiento
                </h3>
                <p className="text-xs text-slate-500">
                  Operación #{movementToRevert.id} · {movementToRevert.productName}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 leading-relaxed">
              Para garantizar la trazabilidad contable, el movimiento original no será eliminado. Se generará un movimiento inverso compensatorio con registro del usuario y motivo.
            </p>

            <div className="mb-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Motivo obligatorio de la reversión *
              </label>
              <textarea
                rows={3}
                required
                value={reversalReason}
                onChange={e => setReversalReason(e.target.value)}
                placeholder="Indica el motivo de corrección (ej. Error en digitación de cantidad de rollos)..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMovementToRevert(null)}
                disabled={reverting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRevertSubmit}
                disabled={reverting}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm disabled:opacity-50"
              >
                {reverting ? 'Procesando...' : 'Confirmar Reversión'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice / Document Attachment Viewer Modal */}
      <AttachmentViewerModal
        isOpen={Boolean(viewerMovement?.attachmentUrl)}
        onClose={() => setViewerMovement(null)}
        attachmentUrl={viewerMovement?.attachmentUrl}
        attachmentName={viewerMovement?.attachmentName}
        attachmentType={viewerMovement?.attachmentType}
        attachmentSize={viewerMovement?.attachmentSize}
        title={viewerMovement ? `Factura de Movimiento (${viewerMovement.productName})` : 'Factura Adjunta'}
      />
    </div>
  );
};
