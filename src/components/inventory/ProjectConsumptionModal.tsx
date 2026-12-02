import React, { useState } from 'react';
import { X, FolderKanban, Package, AlertCircle, ArrowRight, DollarSign, CheckCircle2 } from 'lucide-react';
import { Project, InventoryProduct } from '@/src/types';
import { consumeMaterialForProject } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';

interface ProjectConsumptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  products: InventoryProduct[];
  initialProduct?: InventoryProduct | null;
  initialProject?: Project | null;
  onConsumed: () => void;
  companyId?: string;
  userName?: string;
}

export const ProjectConsumptionModal: React.FC<ProjectConsumptionModalProps> = ({
  isOpen,
  onClose,
  projects,
  products,
  initialProduct,
  initialProject,
  onConsumed,
  companyId,
  userName = 'Administrador'
}) => {
  const { addToast } = useToast();
  const [projectId, setProjectId] = useState<string>(initialProject?.id || projects[0]?.id || '');
  const [productId, setProductId] = useState<string>(initialProduct?.id || products[0]?.id || '');
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedProject = projects.find(p => p.id === projectId);
  const selectedProduct = products.find(p => p.id === productId);

  const unitCost = selectedProduct?.averageCost || selectedProduct?.purchasePrice || 0;
  const totalCost = (Number(quantity) || 0) * unitCost;
  const isStockSufficient = selectedProduct ? selectedProduct.currentStock >= quantity : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedProject) {
      setFormError('Seleccione un proyecto de destino');
      return;
    }

    if (!selectedProduct) {
      setFormError('Seleccione un material del inventario');
      return;
    }

    if (quantity <= 0) {
      setFormError('La cantidad a consumir debe ser mayor a 0');
      return;
    }

    if (selectedProduct.currentStock < quantity) {
      setFormError(`Stock insuficiente. Solo hay ${selectedProduct.currentStock} ${selectedProduct.unit} disponibles.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await consumeMaterialForProject({
        projectId: selectedProject.id,
        projectName: selectedProject.name,
        productId: selectedProduct.id,
        quantity: Number(quantity),
        notes: notes.trim() || undefined
      }, userName, companyId);

      if (!res.success) {
        setFormError(res.error || 'Error al procesar el consumo');
        setSubmitting(false);
        return;
      }

      addToast(
        `Material consumido exitosamente. Se descontaron ${quantity} ${selectedProduct.unit} y se cargaron $${totalCost.toLocaleString('es-CO')} a los costos del proyecto '${selectedProject.name}'.`,
        'success'
      );
      onConsumed();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Error inesperado al consumir material');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Asignar Insumo / Material a Proyecto
              </h3>
              <p className="text-xs text-slate-500">
                Descuenta stock real y suma costo directo a la rentabilidad del proyecto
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
          {/* Project Select */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              1. Seleccione el Proyecto Destino *
            </label>
            <select
              required
              value={projectId}
              onChange={e => setProjectId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              {projects.map(proj => (
                <option key={proj.id} value={proj.id}>
                  {proj.name} ({proj.clientName || 'Cliente'}) — Estado: {proj.status}
                </option>
              ))}
            </select>
            {selectedProject && (
              <p className="text-[11px] text-slate-500 mt-1">
                Costos acumulados actuales del proyecto: <strong className="text-slate-800 dark:text-slate-200 font-mono">${selectedProject.totalCosts.toLocaleString('es-CO')}</strong>
              </p>
            )}
          </div>

          {/* Product Select */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              2. Seleccione el Material / Insumo *
            </label>
            <select
              required
              value={productId}
              onChange={e => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (SKU: {p.sku}) — Stock disponible: {p.currentStock} {p.unit}
                </option>
              ))}
            </select>
            {selectedProduct && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-md">
                <span>Disponible: <strong className={selectedProduct.currentStock <= 0 ? 'text-rose-600' : 'text-emerald-600 font-bold'}>{selectedProduct.currentStock} {selectedProduct.unit}</strong></span>
                <span>Costo promedio unitario: <strong className="font-mono text-slate-800 dark:text-slate-200">${unitCost.toLocaleString('es-CO')}</strong></span>
              </div>
            )}
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              3. Cantidad a Consumir en Obra / Taller *
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              required
              value={quantity}
              onChange={e => setQuantity(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
            {selectedProduct && (
              <span className={`text-[11px] block mt-1 font-medium ${isStockSufficient ? 'text-slate-500' : 'text-rose-600 font-bold'}`}>
                {isStockSufficient 
                  ? `Quedarán ${selectedProduct.currentStock - quantity} ${selectedProduct.unit} en stock.` 
                  : `⚠️ La cantidad supera el stock actual disponible (${selectedProduct.currentStock} ${selectedProduct.unit}).`}
              </span>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Notas / Especificación de Uso (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="ej. Impresión de 3 pendones para fachada principal"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Cost preview card */}
          <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800 space-y-1 text-xs">
            <div className="flex justify-between text-indigo-900 dark:text-indigo-200">
              <span>Costo Total a Cargar al Proyecto:</span>
              <span className="font-bold font-mono text-sm">${totalCost.toLocaleString('es-CO')}</span>
            </div>
            <p className="text-[10px] text-indigo-700/80 dark:text-indigo-400">
              Se creará un registro de costo en categoría 'Materiales' y se actualizará automáticamente el margen de ganancia del proyecto.
            </p>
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
              disabled={submitting || !isStockSufficient}
              className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Confirmando Salida...' : 'Confirmar Salida y Costeo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
