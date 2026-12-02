import React, { useState, useEffect } from 'react';
import { X, Package, Barcode, DollarSign, Layers, MapPin, AlertCircle, Info } from 'lucide-react';
import { 
  InventoryProduct, 
  InventoryCategory, 
  InventoryWarehouse,
  ProductType, 
  ProductUnit, 
  ProductStatus 
} from '@/src/types';
import { createProduct, updateProduct } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit?: InventoryProduct | null;
  categories: InventoryCategory[];
  warehouses: InventoryWarehouse[];
  onSaved: () => void;
  companyId?: string;
  userName?: string;
}

const UNITS: ProductUnit[] = [
  'Unidad',
  'Metro',
  'M2',
  'Kg',
  'Litro',
  'Galón',
  'Rollo',
  'Paquete',
  'Caja',
  'Pliego',
  'Kit'
];

const PRODUCT_TYPES: { value: ProductType; label: string; desc: string }[] = [
  { value: 'COMERCIALIZABLE', label: 'Producto Comercializable', desc: 'Artículo listo para reventa directa al cliente' },
  { value: 'MATERIA_PRIMA', label: 'Materia Prima', desc: 'Material transformado en procesos de producción (ej. Vinilo, Lona, Acrílico)' },
  { value: 'INSUMO', label: 'Insumo Operativo', desc: 'Material consumido durante la fabricación (ej. Tintas, Cintas, Solventes)' },
  { value: 'PRODUCTO_TERMINADO', label: 'Producto Terminado', desc: 'Manufacturado internamente listo para entrega' }
];

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  categories,
  warehouses,
  onSaved,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const isEditing = !!productToEdit;

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [type, setType] = useState<ProductType>('MATERIA_PRIMA');
  const [unit, setUnit] = useState<ProductUnit>('Unidad');
  const [purchasePrice, setPurchasePrice] = useState<number>(0);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [warehouseId, setWarehouseId] = useState('');
  const [status, setStatus] = useState<ProductStatus>('ACTIVO');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (productToEdit) {
      setName(productToEdit.name);
      setSku(productToEdit.sku);
      setBarcode(productToEdit.barcode || '');
      setDescription(productToEdit.description || '');
      setCategoryId(productToEdit.categoryId || categories[0]?.id || '');
      setType(productToEdit.type || 'MATERIA_PRIMA');
      setUnit(productToEdit.unit || 'Unidad');
      setPurchasePrice(productToEdit.purchasePrice || 0);
      setSalePrice(productToEdit.salePrice || 0);
      setMinStock(productToEdit.minStock || 0);
      setWarehouseId(productToEdit.warehouseId || warehouses[0]?.id || '');
      setStatus(productToEdit.status || 'ACTIVO');
      setImageUrl(productToEdit.imageUrl || '');
      setInitialStock(0); // Not used on edit
    } else {
      setName('');
      setSku('');
      setBarcode('');
      setDescription('');
      setCategoryId(categories[0]?.id || '');
      setType('MATERIA_PRIMA');
      setUnit('Rollo');
      setPurchasePrice(0);
      setSalePrice(0);
      setMinStock(5);
      setInitialStock(0);
      setWarehouseId(warehouses[0]?.id || '');
      setStatus('ACTIVO');
      setImageUrl('');
    }
    setFormError(null);
  }, [productToEdit, isOpen, categories, warehouses]);

  if (!isOpen) return null;

  // Realtime profit margin calculation
  const marginPercent = salePrice > 0 ? Math.round(((salePrice - purchasePrice) / salePrice) * 100) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('El nombre del producto es obligatorio');
      return;
    }

    if (!sku.trim()) {
      setFormError('El SKU o código de referencia interna es obligatorio');
      return;
    }

    if (!categoryId) {
      setFormError('Seleccione una categoría para el producto');
      return;
    }

    setSubmitting(true);
    const selectedCategory = categories.find(c => c.id === categoryId);
    const selectedWarehouse = warehouses.find(w => w.id === warehouseId);

    try {
      if (isEditing && productToEdit) {
        const res = await updateProduct(productToEdit.id, {
          name: name.trim(),
          sku: sku.trim().toUpperCase(),
          barcode: barcode.trim(),
          description: description.trim(),
          categoryId,
          categoryName: selectedCategory?.name || '',
          type,
          unit,
          purchasePrice: Number(purchasePrice) || 0,
          salePrice: Number(salePrice) || 0,
          minStock: Number(minStock) || 0,
          warehouseId,
          warehouseName: selectedWarehouse?.name || '',
          status,
          imageUrl: imageUrl.trim()
        }, userName, companyId);

        if (!res.success) {
          setFormError(res.error || 'Error al actualizar el producto');
          setSubmitting(false);
          return;
        }

        addToast('Producto actualizado correctamente', 'success');
      } else {
        const res = await createProduct({
          name: name.trim(),
          sku: sku.trim().toUpperCase(),
          barcode: barcode.trim(),
          description: description.trim(),
          categoryId,
          categoryName: selectedCategory?.name || '',
          type,
          unit,
          purchasePrice: Number(purchasePrice) || 0,
          salePrice: Number(salePrice) || 0,
          minStock: Number(minStock) || 0,
          initialStock: Number(initialStock) || 0,
          warehouseId,
          warehouseName: selectedWarehouse?.name || '',
          status,
          imageUrl: imageUrl.trim()
        }, userName, companyId);

        if (!res.success) {
          setFormError(res.error || 'Error al crear el producto');
          setSubmitting(false);
          return;
        }

        addToast('Producto creado exitosamente en el inventario', 'success');
      }

      onSaved();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Error inesperado al guardar el producto');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Editar Producto del Catálogo' : 'Nuevo Producto en Inventario'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditing ? `Modificando referencia ${productToEdit?.sku}` : 'Registro con validación de SKU único y valoración CPP'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nombre del Producto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="ej. Vinilo Adhesivo Blanco Brillante 1.52m"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              />
            </div>

            {/* SKU */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                SKU / Referencia Interna *
              </label>
              <input
                type="text"
                required
                value={sku}
                onChange={e => setSku(e.target.value)}
                placeholder="ej. VIN-BL-152"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase focus:ring-2 focus:ring-blue-500 outline-hidden"
              />
              <span className="text-[10px] text-slate-400">Identificador único dentro de la empresa</span>
            </div>

            {/* Barcode */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Barcode className="w-3.5 h-3.5 text-slate-400" />
                <span>Código de Barras (Opcional)</span>
              </label>
              <input
                type="text"
                value={barcode}
                onChange={e => setBarcode(e.target.value)}
                placeholder="ej. 7701234567890"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:ring-2 focus:ring-blue-500 outline-hidden"
              />
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Categoría *
              </label>
              <select
                required
                value={categoryId}
                onChange={e => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            {/* Type */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tipo de Artículo *
              </label>
              <select
                value={type}
                onChange={e => setType(e.target.value as ProductType)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                {PRODUCT_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            {/* Unit */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Unidad de Medida *
              </label>
              <select
                value={unit}
                onChange={e => setUnit(e.target.value as ProductUnit)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            {/* Warehouse */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Bodega / Ubicación Predeterminada</span>
              </label>
              <select
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              >
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>

            {/* Purchase Price */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Precio de Compra / Costo Adquisición ($) *
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={purchasePrice || ''}
                onChange={e => setPurchasePrice(Number(e.target.value))}
                placeholder="0"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-mono"
              />
            </div>

            {/* Sale Price */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Precio de Venta Sugerido ($)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={salePrice || ''}
                onChange={e => setSalePrice(Number(e.target.value))}
                placeholder="0"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-mono"
              />
              {salePrice > 0 && (
                <div className="flex justify-between text-[11px] mt-1 font-medium">
                  <span className="text-slate-400">Margen estimado:</span>
                  <span className={marginPercent >= 30 ? 'text-emerald-500 font-bold' : 'text-amber-500 font-bold'}>
                    {marginPercent}% (${(salePrice - purchasePrice).toLocaleString('es-CO')})
                  </span>
                </div>
              )}
            </div>

            {/* Minimum Stock */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Stock Mínimo de Alerta *
              </label>
              <input
                type="number"
                min="0"
                required
                value={minStock}
                onChange={e => setMinStock(Number(e.target.value))}
                placeholder="5"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-mono"
              />
              <span className="text-[10px] text-slate-400">Genera alerta cuando el saldo sea menor o igual</span>
            </div>

            {/* Initial Stock (Only during product creation) */}
            {!isEditing ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Stock Inicial (Carga Inicial)
                </label>
                <input
                  type="number"
                  min="0"
                  value={initialStock || ''}
                  onChange={e => setInitialStock(Number(e.target.value))}
                  placeholder="0"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden font-mono"
                />
                <span className="text-[10px] text-slate-400">Crea movimiento de ajuste positivo automático</span>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Estado del Producto
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as ProductStatus)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
                >
                  <option value="ACTIVO">ACTIVO</option>
                  <option value="INACTIVO">INACTIVO</option>
                </select>
              </div>
            )}

            {/* Description */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Descripción / Especificaciones Técnicas
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Detalles sobre presentación, calibre, compatibilidad..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-hidden"
              />
            </div>
          </div>

          {/* Non-destructive notice */}
          {isEditing && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-slate-500 text-[11px] flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500 shrink-0" />
              <span>
                Esta edición no altera el historial previo de movimientos ni modifica retroactivamente los costos históricos confirmados en el Kardex.
              </span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-500/20 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Registrar Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
