import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  Download, 
  Printer, 
  Calendar, 
  DollarSign, 
  Layers, 
  TrendingUp, 
  FolderKanban, 
  Package,
  FileSpreadsheet
} from 'lucide-react';
import { 
  InventoryProduct, 
  InventoryMovement, 
  PurchaseOrder, 
  InventoryCategory,
  Project
} from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';

interface InventoryReportsTabProps {
  products: InventoryProduct[];
  movements: InventoryMovement[];
  purchases: PurchaseOrder[];
  categories: InventoryCategory[];
  projects: Project[];
}

type ReportType = 'VALUATION' | 'PROJECT_CONSUMPTION' | 'ROTATION' | 'PURCHASES' | 'ADJUSTMENTS';

export const InventoryReportsTab: React.FC<InventoryReportsTabProps> = ({
  products,
  movements,
  purchases,
  categories,
  projects
}) => {
  const [reportType, setReportType] = useState<ReportType>('VALUATION');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [datePeriod, setDatePeriod] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // 1. Valuation Report Calculation
  const valuationData = useMemo(() => {
    const filtered = products.filter(p => selectedCategory === 'ALL' || p.categoryId === selectedCategory);
    const totalUnits = filtered.reduce((acc, p) => acc + p.currentStock, 0);
    const totalCostValue = filtered.reduce((acc, p) => acc + (p.currentStock * (p.averageCost || p.purchasePrice)), 0);
    const totalSaleValue = filtered.reduce((acc, p) => acc + (p.currentStock * p.salePrice), 0);
    const potentialProfit = Math.max(totalSaleValue - totalCostValue, 0);

    return { filtered, totalUnits, totalCostValue, totalSaleValue, potentialProfit };
  }, [products, selectedCategory]);

  // 2. Project Consumption Report
  const projectConsumptionData = useMemo(() => {
    const list = movements.filter(m => m.type === 'CONSUMO_PROYECTO' && m.status === 'CONFIRMADO');
    const groupedByProject: Record<string, { projectName: string; totalUnits: number; totalCost: number; items: typeof list }> = {};

    list.forEach(m => {
      const key = m.projectId || 'sin-proyecto';
      if (!groupedByProject[key]) {
        groupedByProject[key] = {
          projectName: m.projectName || 'Proyecto General',
          totalUnits: 0,
          totalCost: 0,
          items: []
        };
      }
      groupedByProject[key].totalUnits += m.quantity;
      groupedByProject[key].totalCost += m.totalCost;
      groupedByProject[key].items.push(m);
    });

    return Object.values(groupedByProject);
  }, [movements]);

  // 3. Rotation Report (Highest turnover)
  const rotationData = useMemo(() => {
    const counts: Record<string, { name: string; sku: string; unitsOut: number; costOut: number; currentStock: number; unit: string }> = {};

    movements
      .filter(m => ['SALIDA_VENTA', 'CONSUMO_PROYECTO'].includes(m.type) && m.status === 'CONFIRMADO')
      .forEach(m => {
        if (!counts[m.productId]) {
          const prod = products.find(p => p.id === m.productId);
          counts[m.productId] = {
            name: m.productName,
            sku: m.sku,
            unitsOut: 0,
            costOut: 0,
            currentStock: prod?.currentStock || 0,
            unit: prod?.unit || 'uds'
          };
        }
        counts[m.productId].unitsOut += m.quantity;
        counts[m.productId].costOut += m.totalCost;
      });

    return Object.values(counts).sort((a, b) => b.unitsOut - a.unitsOut);
  }, [movements, products]);

  // 4. Purchases Report
  const purchasesData = useMemo(() => {
    return purchases.filter(p => !datePeriod || (p.date || p.createdAt).startsWith(datePeriod));
  }, [purchases, datePeriod]);

  // 5. Adjustments & Returns Report
  const adjustmentsData = useMemo(() => {
    return movements.filter(m => 
      ['AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'DEVOLUCION_CLIENTE', 'DEVOLUCION_PROVEEDOR', 'REVERSION_MOVIMIENTO'].includes(m.type)
    );
  }, [movements]);

  const handlePrint = () => {
    window.print();
  };

  const exportCurrentReportCSV = () => {
    let headers: string[] = [];
    let rows: any[][] = [];
    let filename = `reporte_inventario_${reportType.toLowerCase()}`;

    if (reportType === 'VALUATION') {
      headers = ['SKU', 'Producto', 'Categoría', 'Stock Actual', 'Unidad', 'Costo Promedio (CPP)', 'Valoración Total Costo', 'Precio Venta', 'Valor Venta Potencial'];
      rows = valuationData.filtered.map(p => [
        p.sku,
        `"${p.name}"`,
        p.categoryName || 'General',
        p.currentStock,
        p.unit,
        p.averageCost || p.purchasePrice,
        p.currentStock * (p.averageCost || p.purchasePrice),
        p.salePrice,
        p.currentStock * p.salePrice
      ]);
    } else if (reportType === 'PROJECT_CONSUMPTION') {
      headers = ['Proyecto', 'Unidades Consumidas', 'Costo Total Materiales'];
      rows = projectConsumptionData.map(p => [
        `"${p.projectName}"`,
        p.totalUnits,
        p.totalCost
      ]);
    } else if (reportType === 'ROTATION') {
      headers = ['SKU', 'Producto', 'Unidades Despachadas / Consumidas', 'Costo Total Salidas', 'Stock Actual'];
      rows = rotationData.map(r => [
        r.sku,
        `"${r.name}"`,
        r.unitsOut,
        r.costOut,
        r.currentStock
      ]);
    } else if (reportType === 'PURCHASES') {
      headers = ['Orden', 'Proveedor', 'Fecha', 'Subtotal', 'Impuestos', 'Total', 'Estado'];
      rows = purchasesData.map(p => [
        p.orderNumber,
        `"${p.supplierName}"`,
        p.date,
        p.subtotal,
        p.taxTotal,
        p.total,
        p.status
      ]);
    } else if (reportType === 'ADJUSTMENTS') {
      headers = ['ID Movimiento', 'Tipo', 'Producto', 'SKU', 'Cantidad', 'Costo Unitario', 'Total', 'Fecha', 'Motivo', 'Responsable'];
      rows = adjustmentsData.map(m => [
        m.id,
        m.type,
        `"${m.productName}"`,
        m.sku,
        m.quantity,
        m.unitCost,
        m.totalCost,
        m.date,
        `"${m.reason}"`,
        `"${m.userName || ''}"`
      ]);
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Centro de Reportes y Análisis de Inventario
          </h2>
          <p className="text-xs text-slate-500">
            Valoración contable CPP, consumo directo en proyectos y rotación de materiales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCurrentReportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold border border-emerald-200 dark:border-emerald-800 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar CSV / Excel</span>
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-semibold transition-colors"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Imprimir Informe</span>
          </button>
        </div>
      </div>

      {/* Tabs / Report Selector */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setReportType('VALUATION')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            reportType === 'VALUATION'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
          }`}
        >
          Valoración de Inventario (CPP)
        </button>

        <button
          onClick={() => setReportType('PROJECT_CONSUMPTION')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            reportType === 'PROJECT_CONSUMPTION'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
          }`}
        >
          Consumo de Materiales por Proyecto
        </button>

        <button
          onClick={() => setReportType('ROTATION')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            reportType === 'ROTATION'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
          }`}
        >
          Rotación y Mayores Salidas
        </button>

        <button
          onClick={() => setReportType('PURCHASES')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            reportType === 'PURCHASES'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
          }`}
        >
          Compras por Periodo
        </button>

        <button
          onClick={() => setReportType('ADJUSTMENTS')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            reportType === 'ADJUSTMENTS'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
          }`}
        >
          Ajustes y Devoluciones
        </button>
      </div>

      {/* REPORT CONTENT: VALUATION */}
      {reportType === 'VALUATION' && (
        <div className="space-y-4">
          {/* Valuation Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-semibold uppercase">Total Unidades en Stock</span>
              <p className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {valuationData.totalUnits.toLocaleString('es-CO')} uds
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-semibold uppercase">Valor Total al Costo (CPP)</span>
              <p className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                ${valuationData.totalCostValue.toLocaleString('es-CO')}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-semibold uppercase">Valor Potencial a la Venta</span>
              <p className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
                ${valuationData.totalSaleValue.toLocaleString('es-CO')}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 font-semibold uppercase">Margen Bruto Proyectado</span>
              <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                ${valuationData.potentialProfit.toLocaleString('es-CO')}
              </p>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Detalle por Producto ({valuationData.filtered.length} referencias)
              </span>
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="ALL">Todas las Categorías</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Producto</th>
                    <th className="py-2.5 px-3">Categoría</th>
                    <th className="py-2.5 px-3 text-center">Stock Actual</th>
                    <th className="py-2.5 px-3 text-right">Costo Promedio (CPP)</th>
                    <th className="py-2.5 px-3 text-right">Valoración al Costo</th>
                    <th className="py-2.5 px-3 text-right">Precio Venta</th>
                    <th className="py-2.5 px-3 text-right">Valor Venta Potencial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {valuationData.filtered.map(p => {
                    const itemCostVal = p.currentStock * (p.averageCost || p.purchasePrice);
                    const itemSaleVal = p.currentStock * p.salePrice;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono text-blue-600 dark:text-blue-400 font-bold">
                          {p.sku}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                          {p.categoryName || 'General'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold font-mono text-slate-900 dark:text-white">
                          {p.currentStock} {p.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">
                          ${(p.averageCost || p.purchasePrice).toLocaleString('es-CO')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          ${itemCostVal.toLocaleString('es-CO')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">
                          ${p.salePrice.toLocaleString('es-CO')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                          ${itemSaleVal.toLocaleString('es-CO')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT CONTENT: PROJECT CONSUMPTION */}
      {reportType === 'PROJECT_CONSUMPTION' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Materiales e Insumos Consumidos por Proyecto Comercial
              </h3>
            </div>

            {projectConsumptionData.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No hay consumos de inventario asociados a proyectos registrados aún.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {projectConsumptionData.map((group, idx) => (
                  <div key={idx} className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FolderKanban className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {group.projectName}
                        </h4>
                      </div>
                      <div className="text-xs font-mono">
                        <span className="text-slate-400 mr-2">Costo total cargado:</span>
                        <strong className="text-indigo-600 dark:text-indigo-400 text-sm">
                          ${group.totalCost.toLocaleString('es-CO')}
                        </strong>
                      </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/40 rounded-lg p-2.5 text-xs">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[10px] uppercase font-bold text-slate-400 border-b border-slate-200 dark:border-slate-700 pb-1">
                            <th className="py-1">Material / SKU</th>
                            <th className="py-1 text-center">Cantidad</th>
                            <th className="py-1 text-right">Costo Unitario</th>
                            <th className="py-1 text-right">Total</th>
                            <th className="py-1">Fecha</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                          {group.items.map(m => (
                            <tr key={m.id}>
                              <td className="py-1 font-medium text-slate-900 dark:text-white">{m.productName} ({m.sku})</td>
                              <td className="py-1 text-center font-mono font-bold text-slate-900 dark:text-white">{m.quantity}</td>
                              <td className="py-1 text-right font-mono text-slate-700 dark:text-slate-200">${m.unitCost.toLocaleString('es-CO')}</td>
                              <td className="py-1 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">${m.totalCost.toLocaleString('es-CO')}</td>
                              <td className="py-1 text-slate-400">{m.date}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REPORT CONTENT: ROTATION */}
      {reportType === 'ROTATION' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Productos con Mayor Rotación y Salidas Totales
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-3">Ranking</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Producto</th>
                    <th className="py-2.5 px-3 text-center">Unidades Despachadas</th>
                    <th className="py-2.5 px-3 text-right">Costo Acumulado Salidas</th>
                    <th className="py-2.5 px-3 text-center">Stock Actual Disponible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rotationData.map((item, idx) => (
                    <tr key={item.sku} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-400">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-600 dark:text-blue-400 font-bold">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold font-mono text-rose-600 dark:text-rose-400">
                        {item.unitsOut} {item.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ${item.costOut.toLocaleString('es-CO')}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                        {item.currentStock} {item.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT CONTENT: PURCHASES */}
      {reportType === 'PURCHASES' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Historial Consolidado de Compras a Proveedores ({purchasesData.length} órdenes)
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Periodo:</span>
                <input
                  type="month"
                  value={datePeriod}
                  onChange={(e) => setDatePeriod(e.target.value)}
                  className="px-2 py-1 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-3">Orden #</th>
                    <th className="py-2.5 px-3">Proveedor</th>
                    <th className="py-2.5 px-3">Fecha</th>
                    <th className="py-2.5 px-3 text-right">Subtotal</th>
                    <th className="py-2.5 px-3 text-right">Impuestos</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {purchasesData.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">{po.orderNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{po.supplierName}</td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{po.date}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">${po.subtotal.toLocaleString('es-CO')}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">${po.taxTotal.toLocaleString('es-CO')}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">${po.total.toLocaleString('es-CO')}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-[10px]">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {po.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {purchasesData.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No hay órdenes de compra registradas en el periodo seleccionado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT CONTENT: ADJUSTMENTS */}
      {reportType === 'ADJUSTMENTS' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Auditoría de Ajustes de Inventario y Devoluciones ({adjustmentsData.length} registros)
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-3">Tipo</th>
                    <th className="py-2.5 px-3">Producto / SKU</th>
                    <th className="py-2.5 px-3 text-center">Cantidad</th>
                    <th className="py-2.5 px-3 text-right">Costo Unitario</th>
                    <th className="py-2.5 px-3 text-right">Valor Total</th>
                    <th className="py-2.5 px-3">Motivo / Causa</th>
                    <th className="py-2.5 px-3">Responsable</th>
                    <th className="py-2.5 px-3">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {adjustmentsData.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-[10px]">
                        <span className={`px-2 py-0.5 rounded-full ${
                          m.type.includes('POSITIVO') ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' :
                          m.type.includes('NEGATIVO') ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' :
                          'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                          {m.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 dark:text-white block">{m.productName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">Ref: {m.sku}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold font-mono text-slate-900 dark:text-white">
                        {m.quantity ?? 0}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">
                        ${(Number(m.unitCost) || 0).toLocaleString('es-CO')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ${(Number(m.totalCost) || 0).toLocaleString('es-CO')}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">{m.reason}</td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{m.userName || 'Sistema'}</td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{m.date}</td>
                    </tr>
                  ))}
                  {adjustmentsData.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No hay ajustes ni devoluciones registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
