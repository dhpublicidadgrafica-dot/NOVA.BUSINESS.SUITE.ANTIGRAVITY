import React, { useMemo } from 'react';
import { 
  Package, 
  Boxes, 
  DollarSign, 
  AlertTriangle, 
  XCircle, 
  ArrowDownLeft, 
  ArrowUpRight, 
  ShoppingCart,
  Plus,
  RefreshCw,
  FolderKanban,
  Building2,
  TrendingUp,
  BarChart2
} from 'lucide-react';
import { 
  InventoryProduct, 
  InventoryMovement, 
  PurchaseOrder, 
  InventoryCategory,
  InventoryWarehouse,
  DatePeriodFilter
} from '@/src/types';
import { DashboardCard } from '@/src/components/common/DashboardCard';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { StatusBadge } from '@/src/components/common/StatusBadge';

interface InventoryDashboardProps {
  products: InventoryProduct[];
  movements: InventoryMovement[];
  purchases: PurchaseOrder[];
  categories: InventoryCategory[];
  warehouses: InventoryWarehouse[];
  onOpenProductModal: () => void;
  onOpenMovementModal: () => void;
  onOpenConsumptionModal: () => void;
  onOpenPurchaseModal: () => void;
  onSelectProduct: (p: InventoryProduct) => void;
  onSwitchTab: (tab: string) => void;
}

export const InventoryDashboard: React.FC<InventoryDashboardProps> = ({
  products,
  movements,
  purchases,
  categories,
  warehouses,
  onOpenProductModal,
  onOpenMovementModal,
  onOpenConsumptionModal,
  onOpenPurchaseModal,
  onSelectProduct,
  onSwitchTab
}) => {
  // 1. Core KPIs
  const activeProducts = useMemo(() => products.filter(p => p.status === 'ACTIVO'), [products]);
  
  const totalUnits = useMemo(() => {
    return activeProducts.reduce((acc, p) => acc + (Number(p.currentStock) || 0), 0);
  }, [activeProducts]);

  const totalValuation = useMemo(() => {
    return activeProducts.reduce((acc, p) => {
      const stock = Number(p.currentStock) || 0;
      const cost = Number(p.averageCost || p.purchasePrice) || 0;
      return acc + (stock * cost);
    }, 0);
  }, [activeProducts]);

  const lowStockProducts = useMemo(() => {
    return activeProducts.filter(p => p.currentStock > 0 && p.currentStock <= p.minStock);
  }, [activeProducts]);

  const outOfStockProducts = useMemo(() => {
    return activeProducts.filter(p => p.currentStock <= 0);
  }, [activeProducts]);

  // Current month movements
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const currentMonthMovements = useMemo(() => {
    return movements.filter(m => (m.date || m.createdAt).startsWith(currentMonthStr) && m.status === 'CONFIRMADO');
  }, [movements, currentMonthStr]);

  const incomingPeriod = useMemo(() => {
    const list = currentMonthMovements.filter(m => 
      ['ENTRADA_COMPRA', 'DEVOLUCION_CLIENTE', 'AJUSTE_POSITIVO'].includes(m.type)
    );
    const units = list.reduce((acc, m) => acc + (Number(m.quantity) || 0), 0);
    const cost = list.reduce((acc, m) => acc + (Number(m.totalCost) || 0), 0);
    return { count: list.length, units, cost };
  }, [currentMonthMovements]);

  const outgoingPeriod = useMemo(() => {
    const list = currentMonthMovements.filter(m => 
      ['SALIDA_VENTA', 'CONSUMO_PROYECTO', 'DEVOLUCION_PROVEEDOR', 'AJUSTE_NEGATIVO'].includes(m.type)
    );
    const units = list.reduce((acc, m) => acc + (Number(m.quantity) || 0), 0);
    const cost = list.reduce((acc, m) => acc + (Number(m.totalCost) || 0), 0);
    return { count: list.length, units, cost };
  }, [currentMonthMovements]);

  const periodPurchases = useMemo(() => {
    return purchases.filter(p => (p.date || p.createdAt).startsWith(currentMonthStr));
  }, [purchases, currentMonthStr]);

  const purchasesTotal = useMemo(() => {
    return periodPurchases.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
  }, [periodPurchases]);

  const pendingPurchases = useMemo(() => {
    return purchases.filter(p => p.status === 'PENDIENTE' || p.status === 'PARCIALMENTE_RECIBIDO');
  }, [purchases]);

  // Movement categories distribution
  const movementTypeBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    currentMonthMovements.forEach(m => {
      counts[m.type] = (counts[m.type] || 0) + (Number(m.quantity) || 0);
    });
    return counts;
  }, [currentMonthMovements]);

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Boxes className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            Control de Inventario y Existencias
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Valoración continua por Costo Promedio Ponderado (CPP) · Periodo: {currentMonthStr}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenConsumptionModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-semibold border border-indigo-200 dark:border-indigo-800 transition-colors"
          >
            <FolderKanban className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Consumo a Proyecto</span>
          </button>

          <button
            onClick={onOpenMovementModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-slate-500" />
            <span>Ajuste / Movimiento</span>
          </button>

          <button
            onClick={onOpenPurchaseModal}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold border border-emerald-200 dark:border-emerald-800 transition-colors"
          >
            <ShoppingCart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Nueva Compra</span>
          </button>

          <button
            onClick={onOpenProductModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs shadow-blue-500/30 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto</span>
          </button>
        </div>
      </div>

      {/* Critical Stock Alert Banner if any items low/out */}
      {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Atención: Hay {outOfStockProducts.length} productos agotados y {lowStockProducts.length} con stock bajo
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Se recomienda emitir órdenes de compra a proveedores para evitar retrasos en producción.
              </p>
            </div>
          </div>
          <button
            onClick={() => onSwitchTab('productos')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0"
          >
            Ver productos afectados
          </button>
        </div>
      )}

      {/* Pending Purchases Alert Banner */}
      {pendingPurchases.length > 0 && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-blue-900 dark:text-blue-200">
                {pendingPurchases.length} orden{pendingPurchases.length > 1 ? 'es' : ''} de compra pendiente{pendingPurchases.length > 1 ? 's' : ''} de recepción física
              </h3>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Registra la recepción parcial o total de mercancía para acreditar los saldos reales al inventario.
              </p>
            </div>
          </div>
          <button
            onClick={() => onSwitchTab('compras')}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0"
          >
            Gestionar recepciones
          </button>
        </div>
      )}

      {/* 8 Main Indicators Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard
          title="Productos Activos"
          value={activeProducts.length}
          comparisonText={`En ${categories.length} categorías`}
          icon={Package}
          iconBg="bg-blue-50 dark:bg-blue-950/40"
          iconColor="text-blue-600 dark:text-blue-400"
        />

        <DashboardCard
          title="Unidades en Stock"
          value={totalUnits.toLocaleString('es-CO')}
          comparisonText="Inventario físico total"
          icon={Boxes}
          iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          iconColor="text-emerald-600 dark:text-emerald-400"
        />

        <DashboardCard
          title="Valoración de Inventario"
          value={totalValuation}
          isCurrency
          comparisonText="Valoración CPP (Costo Promedio)"
          icon={DollarSign}
          iconBg="bg-indigo-50 dark:bg-indigo-950/40"
          iconColor="text-indigo-600 dark:text-indigo-400"
        />

        <DashboardCard
          title="Alertas de Stock"
          value={`${outOfStockProducts.length} agotados / ${lowStockProducts.length} bajos`}
          comparisonText="Requieren reposición inmediata"
          icon={AlertTriangle}
          iconBg={outOfStockProducts.length > 0 ? 'bg-rose-50 dark:bg-rose-950/40' : 'bg-amber-50 dark:bg-amber-950/40'}
          iconColor={outOfStockProducts.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}
        />

        <DashboardCard
          title="Entradas del Mes"
          value={`+${incomingPeriod.units.toLocaleString('es-CO')} uds`}
          comparisonText={`Costo: $${incomingPeriod.cost.toLocaleString('es-CO')}`}
          icon={ArrowDownLeft}
          iconBg="bg-emerald-50 dark:bg-emerald-950/40"
          iconColor="text-emerald-600 dark:text-emerald-400"
        />

        <DashboardCard
          title="Salidas y Consumos"
          value={`-${outgoingPeriod.units.toLocaleString('es-CO')} uds`}
          comparisonText={`Costo: $${outgoingPeriod.cost.toLocaleString('es-CO')}`}
          icon={ArrowUpRight}
          iconBg="bg-rose-50 dark:bg-rose-950/40"
          iconColor="text-rose-600 dark:text-rose-400"
        />

        <DashboardCard
          title="Compras del Mes"
          value={purchasesTotal}
          isCurrency
          comparisonText={`${periodPurchases.length} órdenes registradas`}
          icon={ShoppingCart}
          iconBg="bg-blue-50 dark:bg-blue-950/40"
          iconColor="text-blue-600 dark:text-blue-400"
        />

        <DashboardCard
          title="Bodegas Activas"
          value={warehouses.length}
          comparisonText={warehouses[0]?.name || 'Bodega Principal'}
          icon={Building2}
          iconBg="bg-slate-100 dark:bg-slate-800"
          iconColor="text-slate-600 dark:text-slate-400"
        />
      </div>

      {/* 2-Column Section: Movements Analysis + Low Stock Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Monthly Flow & Breakdown (1 col) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-600" />
                Flujo de Movimientos del Mes
              </h3>
              <span className="text-[11px] font-medium text-slate-500">{currentMonthStr}</span>
            </div>

            {/* In vs Out Ratio Bar */}
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-emerald-600 dark:text-emerald-400">Entradas (+{incomingPeriod.units})</span>
                  <span className="text-rose-600 dark:text-rose-400">Salidas (-{outgoingPeriod.units})</span>
                </div>
                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                  <div 
                    className="bg-emerald-500 h-full transition-all duration-500" 
                    style={{ 
                      width: `${(incomingPeriod.units + outgoingPeriod.units) > 0 ? (incomingPeriod.units / (incomingPeriod.units + outgoingPeriod.units)) * 100 : 50}%` 
                    }} 
                  />
                  <div 
                    className="bg-rose-500 h-full transition-all duration-500" 
                    style={{ 
                      width: `${(incomingPeriod.units + outgoingPeriod.units) > 0 ? (outgoingPeriod.units / (incomingPeriod.units + outgoingPeriod.units)) * 100 : 50}%` 
                    }} 
                  />
                </div>
              </div>

              {/* Breakdown list */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Consumo en Proyectos</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    {movementTypeBreakdown['CONSUMO_PROYECTO'] || 0} uds
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Salidas por Venta</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {movementTypeBreakdown['SALIDA_VENTA'] || 0} uds
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Entradas por Compra</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {movementTypeBreakdown['ENTRADA_COMPRA'] || 0} uds
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Ajustes Positivos / Negativos</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {((movementTypeBreakdown['AJUSTE_POSITIVO'] || 0) + (movementTypeBreakdown['AJUSTE_NEGATIVO'] || 0))} uds
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4">
            <button
              onClick={() => onSwitchTab('movimientos')}
              className="w-full py-2 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors text-center"
            >
              Consultar Kardex Completo →
            </button>
          </div>
        </div>

        {/* Right: Low Stock & Out of Stock Watchlist (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Productos con Stock Crítico o Agotados
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                {outOfStockProducts.length + lowStockProducts.length} en alerta
              </span>
            </div>

            {outOfStockProducts.length === 0 && lowStockProducts.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Boxes className="w-10 h-10 mx-auto text-emerald-500 mb-2 opacity-80" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  ¡Excelente! Todos los productos tienen existencias suficientes.
                </p>
                <p className="text-xs text-slate-500">Ningún artículo está por debajo del stock mínimo.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Producto / SKU</th>
                      <th className="py-2.5 px-3">Categoría</th>
                      <th className="py-2.5 px-3 text-center">Stock Actual</th>
                      <th className="py-2.5 px-3 text-center">Mínimo</th>
                      <th className="py-2.5 px-3 text-right">Costo Promedio</th>
                      <th className="py-2.5 px-3 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {[...outOfStockProducts, ...lowStockProducts].slice(0, 5).map(prod => {
                      const isZero = prod.currentStock <= 0;
                      return (
                        <tr key={prod.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-2.5 px-3">
                            <p className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{prod.name}</p>
                            <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 font-semibold">{prod.sku}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {prod.categoryName || 'General'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-xs ${
                              isZero 
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-400' 
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-400'
                            }`}>
                              {prod.currentStock} {prod.unit}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-500 font-medium">
                            {prod.minStock} {prod.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-slate-900 dark:text-slate-100">
                            ${(prod.averageCost || prod.purchasePrice).toLocaleString('es-CO')}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => onSelectProduct(prod)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors"
                            >
                              Detalle
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 mt-4">
            <span className="text-xs text-slate-500">
              Mostrando los artículos más urgentes para abastecimiento
            </span>
            <button
              onClick={() => onSwitchTab('productos')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Ver catálogo completo ({activeProducts.length}) →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
