import React, { useState, useMemo } from 'react';
import { 
  Package, 
  Search, 
  Filter, 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  AlertTriangle, 
  XCircle, 
  CheckCircle,
  Barcode,
  Layers,
  ArrowUpDown,
  TrendingDown
} from 'lucide-react';
import { InventoryProduct, InventoryCategory, InventoryWarehouse, ProductType, ProductStatus } from '@/src/types';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { deleteProduct } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface ProductsTabProps {
  products: InventoryProduct[];
  categories: InventoryCategory[];
  warehouses: InventoryWarehouse[];
  onOpenCreateModal: () => void;
  onEditProduct: (p: InventoryProduct) => void;
  onSelectProduct: (p: InventoryProduct) => void;
  onConsumeProduct: (p: InventoryProduct) => void;
  companyId?: string;
  userName?: string;
}

export const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  categories,
  warehouses,
  onOpenCreateModal,
  onEditProduct,
  onSelectProduct,
  onConsumeProduct,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT' | 'OK'>('ALL');
  const [productToDelete, setProductToDelete] = useState<InventoryProduct | null>(null);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      // Search text (name, sku, barcode)
      const q = search.toLowerCase().trim();
      const matchesSearch = !q || 
        p.name.toLowerCase().includes(q) || 
        p.sku.toLowerCase().includes(q) || 
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q));

      // Category
      const matchesCategory = selectedCategory === 'ALL' || p.categoryId === selectedCategory;

      // Type
      const matchesType = selectedType === 'ALL' || p.type === selectedType;

      // Status
      const matchesStatus = selectedStatus === 'ALL' || p.status === selectedStatus;

      // Stock condition
      let matchesStock = true;
      if (stockFilter === 'OUT') matchesStock = p.currentStock <= 0;
      else if (stockFilter === 'LOW') matchesStock = p.currentStock > 0 && p.currentStock <= p.minStock;
      else if (stockFilter === 'OK') matchesStock = p.currentStock > p.minStock;

      return matchesSearch && matchesCategory && matchesType && matchesStatus && matchesStock;
    });
  }, [products, search, selectedCategory, selectedType, selectedStatus, stockFilter]);

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    try {
      await deleteProduct(productToDelete.id, userName, companyId);
      addToast(`Producto '${productToDelete.name}' eliminado del catálogo`, 'info');
      setProductToDelete(null);
    } catch (err: any) {
      addToast('Error al eliminar el producto', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Header */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nombre, SKU, código de barras o descripción..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 outline-hidden"
            />
          </div>

          {/* Action button */}
          <button
            onClick={onOpenCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs shadow-blue-500/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto</span>
          </button>
        </div>

        {/* Filter Selects */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mr-2">
            <Filter className="w-3.5 h-3.5" />
            <span className="font-semibold">Filtros:</span>
          </div>

          {/* Category */}
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todas las Categorías</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Type */}
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todos los Tipos</option>
            <option value="COMERCIALIZABLE">Comercializable</option>
            <option value="MATERIA_PRIMA">Materia Prima</option>
            <option value="INSUMO">Insumo</option>
            <option value="PRODUCTO_TERMINADO">Producto Terminado</option>
          </select>

          {/* Stock Condition */}
          <select
            value={stockFilter}
            onChange={e => setStockFilter(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Todos los Stocks</option>
            <option value="OUT">Solo Agotados (0)</option>
            <option value="LOW">Solo Stock Bajo (≤ Mínimo)</option>
            <option value="OK">Stock Normal (&gt; Mínimo)</option>
          </select>

          {/* Status */}
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 outline-hidden"
          >
            <option value="ALL">Cualquier Estado</option>
            <option value="ACTIVO">Solo Activos</option>
            <option value="INACTIVO">Solo Inactivos</option>
          </select>

          {(search || selectedCategory !== 'ALL' || selectedType !== 'ALL' || selectedStatus !== 'ALL' || stockFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearch('');
                setSelectedCategory('ALL');
                setSelectedType('ALL');
                setSelectedStatus('ALL');
                setStockFilter('ALL');
              }}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline ml-auto font-medium"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center text-slate-400 p-4">
            <Package className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No se encontraron productos con los criterios seleccionados
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Prueba cambiando los filtros o registra un nuevo producto en el catálogo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Producto & Referencia</th>
                  <th className="py-3 px-3">Categoría & Tipo</th>
                  <th className="py-3 px-3 text-center">Nivel de Stock</th>
                  <th className="py-3 px-3 text-right">Costo Promedio (CPP)</th>
                  <th className="py-3 px-3 text-right">Precio Venta</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-4 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map(p => {
                  const isOutOfStock = p.currentStock <= 0;
                  const isLow = p.currentStock > 0 && p.currentStock <= p.minStock;

                  return (
                    <tr 
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      {/* Product Name & SKU */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-100 dark:border-blue-900">
                            <Package className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p 
                              onClick={() => onSelectProduct(p)}
                              className="font-bold text-slate-900 dark:text-white truncate hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                              title={p.name}
                            >
                              {p.name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/70 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800">
                                {p.sku}
                              </span>
                              {p.barcode && (
                                <span className="font-mono text-[10px] text-slate-400 flex items-center gap-1">
                                  <Barcode className="w-3 h-3" />
                                  {p.barcode}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category & Type */}
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-700 dark:text-slate-300">
                          {p.categoryName || 'General'}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {p.type.replace('_', ' ')} · {p.unit}
                        </span>
                      </td>

                      {/* Stock Level with Progress */}
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            isOutOfStock
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-400'
                              : isLow
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-400'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-400'
                          }`}>
                            {p.currentStock} {p.unit}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5">
                            Mínimo: {p.minStock} {p.unit}
                          </span>
                        </div>
                      </td>

                      {/* CPP Cost */}
                      <td className="py-3 px-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                        ${(p.averageCost || p.purchasePrice).toLocaleString('es-CO')}
                      </td>

                      {/* Sale Price */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        {p.salePrice > 0 ? `$${p.salePrice.toLocaleString('es-CO')}` : '—'}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.status === 'ACTIVO'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                        }`}>
                          {p.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => onSelectProduct(p)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md transition-colors"
                            title="Ver detalles e historial de Kardex"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => onEditProduct(p)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-md transition-colors"
                            title="Editar información"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setProductToDelete(p)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors"
                            title="Eliminar producto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Mostrando {filteredProducts.length} de {products.length} productos registrados</span>
          <span>Sincronización multi-dispositivo en tiempo real</span>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!productToDelete}
        title="Eliminar Producto"
        message={`¿Estás seguro de que deseas eliminar '${productToDelete?.name}' (SKU: ${productToDelete?.sku})? Se eliminará del catálogo de productos.`}
        confirmLabel="Eliminar"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setProductToDelete(null)}
        isDestructive={true}
      />
    </div>
  );
};
