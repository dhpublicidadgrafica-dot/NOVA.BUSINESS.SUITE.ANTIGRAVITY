import React, { useState, useEffect } from 'react';
import { X, Package, Plus, Trash2, Info } from 'lucide-react';
import { Invoice, Project, Client, InventoryProduct, InvoiceItem } from '@/src/types';
import { createInvoice, updateInvoice } from '@/src/services/invoicesService';
import { subscribeToProducts } from '@/src/services/inventoryService';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { getTodayDateString } from '@/src/utils/formatters';
import { AttachmentUploader } from '@/src/components/common/AttachmentUploader';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { ProcessedAttachment } from '@/src/utils/fileAttachmentUtils';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceToEdit?: Invoice | null;
  projects: Project[];
  clients: Client[];
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  invoiceToEdit,
  projects,
  clients
}) => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [projectId, setProjectId] = useState('');
  const [clientId, setClientId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [dueDate, setDueDate] = useState('');
  const [value, setValue] = useState<number | ''>('');
  const [observations, setObservations] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Inventory Integration state
  const [availableProducts, setAvailableProducts] = useState<InventoryProduct[]>([]);
  const [showInventorySection, setShowInventorySection] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [deductInventory, setDeductInventory] = useState(true);

  // File Attachment state (PDF or Image JPG/PNG)
  const [attachment, setAttachment] = useState<ProcessedAttachment | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  useEffect(() => {
    const unsub = subscribeToProducts(setAvailableProducts, currentCompany?.id);
    return () => unsub();
  }, [currentCompany?.id, isOpen]);

  useEffect(() => {
    if (invoiceToEdit) {
      setInvoiceNumber(invoiceToEdit.invoiceNumber || '');
      setProjectId(invoiceToEdit.projectId || '');
      setClientId(invoiceToEdit.clientId || '');
      setDate(invoiceToEdit.date || getTodayDateString());
      setDueDate(invoiceToEdit.dueDate || '');
      setValue(invoiceToEdit.value ?? '');
      setObservations(invoiceToEdit.observations || '');
      setItems(invoiceToEdit.items || []);
      setDeductInventory(invoiceToEdit.inventoryDeducted ?? false);
      if (invoiceToEdit.items && invoiceToEdit.items.length > 0) {
        setShowInventorySection(true);
      }
      if (invoiceToEdit.attachmentUrl) {
        setAttachment({
          dataUrl: invoiceToEdit.attachmentUrl,
          name: invoiceToEdit.attachmentName || 'Factura.pdf',
          type: invoiceToEdit.attachmentType || 'application/pdf',
          size: invoiceToEdit.attachmentSize || 0
        });
      } else {
        setAttachment(null);
      }
    } else {
      setInvoiceNumber(`FAC-${Math.floor(1000 + Math.random() * 9000)}`);
      setProjectId(projects.length > 0 ? projects[0].id : '');
      const firstProj = projects[0];
      setClientId(firstProj ? firstProj.clientId : (clients[0]?.id || ''));
      setDate(getTodayDateString());
      setDueDate('');
      setValue(firstProj ? firstProj.invoiceValue : '');
      setObservations('');
      setItems([]);
      setDeductInventory(true);
      setShowInventorySection(false);
      setAttachment(null);
    }
  }, [invoiceToEdit, isOpen, projects, clients]);

  // When project changes, auto-fill client and value if available
  const handleProjectChange = (selectedProjectId: string) => {
    setProjectId(selectedProjectId);
    const p = projects.find(item => item.id === selectedProjectId);
    if (p) {
      setClientId(p.clientId);
      if (!invoiceToEdit && !value) {
        setValue(p.invoiceValue);
      }
      if (!dueDate && p.deliveryDate) {
        setDueDate(p.deliveryDate);
      }
    }
  };

  const handleAddItem = (productId: string) => {
    if (!productId) return;
    const prod = availableProducts.find(p => p.id === productId);
    if (!prod) return;
    const newItem: InvoiceItem = {
      id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      quantity: 1,
      unitPrice: prod.salePrice || 0,
      total: prod.salePrice || 0,
      deductInventory: true
    };
    setItems(prev => [...prev, newItem]);
  };

  const handleUpdateItem = (id: string, updates: Partial<InvoiceItem>) => {
    setItems(prev => prev.map(item => {
      if (item.id === id) {
        const updated = { ...item, ...updates };
        updated.total = (updated.quantity || 0) * (updated.unitPrice || 0);
        return updated;
      }
      return item;
    }));
  };

  const handleRemoveItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const itemsTotal = items.reduce((sum, item) => sum + (item.total || 0), 0);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numValue = Number(value) || 0;

    if (!invoiceNumber.trim()) {
      addToast('Ingresa el número de factura', 'warning');
      return;
    }
    if (!projectId) {
      addToast('Selecciona el proyecto asociado', 'warning');
      return;
    }
    if (numValue <= 0) {
      addToast('El valor de la factura debe ser mayor a 0', 'warning');
      return;
    }

    const selectedProj = projects.find(p => p.id === projectId);
    const selectedCli = clients.find(c => c.id === clientId) || clients.find(c => c.id === selectedProj?.clientId);

    setIsSubmitting(true);
    try {
      if (invoiceToEdit) {
        await updateInvoice(invoiceToEdit.id, {
          invoiceNumber,
          projectId,
          projectName: selectedProj?.name || '',
          clientId: selectedCli?.id || clientId,
          clientName: selectedCli?.name || '',
          date,
          dueDate: dueDate || date,
          value: numValue,
          observations,
          items: items.length > 0 ? items : undefined,
          inventoryDeducted: deductInventory && items.length > 0,
          attachmentUrl: attachment?.dataUrl || undefined,
          attachmentName: attachment?.name || undefined,
          attachmentType: attachment?.type || undefined,
          attachmentSize: attachment?.size || undefined
        }, user?.displayName);
        addToast('Factura actualizada correctamente', 'success');
      } else {
        await createInvoice({
          invoiceNumber,
          projectId,
          projectName: selectedProj?.name || '',
          clientId: selectedCli?.id || clientId,
          clientName: selectedCli?.name || '',
          date,
          dueDate: dueDate || date,
          value: numValue,
          observations,
          items: items.length > 0 ? items : undefined,
          inventoryDeducted: deductInventory && items.length > 0,
          attachmentUrl: attachment?.dataUrl,
          attachmentName: attachment?.name,
          attachmentType: attachment?.type,
          attachmentSize: attachment?.size
        }, user?.displayName);
        addToast('Factura registrada y existencias descontadas con éxito', 'success');
      }
      onClose();
    } catch (err) {
      console.error(err);
      addToast('Error al guardar la factura', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {invoiceToEdit ? 'Editar Factura' : '+ Registrar Factura'}
            </h2>
            <p className="text-xs text-slate-500">
              Control de emisión de factura, cliente y fecha de vencimiento
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Número de Factura *
              </label>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={e => setInvoiceNumber(e.target.value)}
                placeholder="Ej. FAC-1001"
                className="w-full px-3.5 py-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Proyecto Asociado *
              </label>
              <select
                required
                value={projectId}
                onChange={e => handleProjectChange(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="">-- Seleccionar proyecto --</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Cliente *
              </label>
              <select
                required
                value={clientId}
                onChange={e => setClientId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              >
                <option value="">-- Seleccionar cliente --</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Valor Factura (COP) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  required
                  value={value}
                  onChange={e => setValue(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fecha de Emisión *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fecha de Vencimiento
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Observaciones
              </label>
              <textarea
                rows={2}
                value={observations}
                onChange={e => setObservations(e.target.value)}
                placeholder="Plazos, orden de compra, observaciones tributarias..."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            {/* Inventory Line Items Section */}
            <div className="sm:col-span-2 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Artículos de Inventario Asociados ({items.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInventorySection(!showInventorySection)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {showInventorySection ? 'Ocultar sección' : '+ Asociar productos'}
                </button>
              </div>

              {showInventorySection && (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700/60 animate-in fade-in duration-150">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      onChange={(e) => {
                        handleAddItem(e.target.value);
                        e.target.value = '';
                      }}
                      defaultValue=""
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    >
                      <option value="" disabled>-- Seleccionar producto para agregar --</option>
                      {availableProducts.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Stock: {p.currentStock} {p.unit}) - Ref: {p.sku}
                        </option>
                      ))}
                    </select>
                  </div>

                  {items.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {items.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{item.productName}</p>
                            <span className="text-[10px] text-slate-500 font-mono">Ref: {item.sku}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label className="text-[10px] text-slate-400 font-medium">Cant:</label>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleUpdateItem(item.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                              className="w-16 px-2 py-1 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-center"
                            />

                            <label className="text-[10px] text-slate-400 font-medium">Precio:</label>
                            <input
                              type="number"
                              min="0"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdateItem(item.id, { unitPrice: Number(e.target.value) || 0 })}
                              className="w-24 px-2 py-1 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-right"
                            />

                            <span className="w-24 text-right font-mono font-bold text-slate-900 dark:text-white text-xs">
                              ${(item.total || 0).toLocaleString('es-CO')}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                              title="Eliminar artículo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={deductInventory}
                          onChange={(e) => setDeductInventory(e.target.checked)}
                          className="rounded text-blue-600 focus:ring-blue-500"
                        />
                        <span>Descontar existencias del inventario al confirmar (SALIDA_VENTA)</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => setValue(itemsTotal)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline text-left sm:text-right"
                      >
                        Copiar total (${itemsTotal.toLocaleString('es-CO')}) a Valor Factura
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* File Attachment Uploader */}
            <div className="sm:col-span-2">
              <AttachmentUploader
                label="Adjuntar Factura o Documento (PDF o Imagen JPG/PNG)"
                helperText="Adjunta la factura emitida en PDF o una foto/escaneo del comprobante en JPG o PNG."
                attachmentUrl={attachment?.dataUrl}
                attachmentName={attachment?.name}
                attachmentType={attachment?.type}
                attachmentSize={attachment?.size}
                onAttachmentChange={setAttachment}
                onViewAttachment={() => setIsViewerOpen(true)}
              />
            </div>

            {/* Regulatory DIAN Notice */}
            <div className="sm:col-span-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong>Aviso normativo:</strong> Este registro es un comprobante comercial y financiero para el control administrativo de NOVA. No genera facturación electrónica avalada por la DIAN.
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg shadow-sm transition-colors"
            >
              {isSubmitting ? 'Guardando...' : invoiceToEdit ? 'Actualizar Factura' : 'Guardar Factura'}
            </button>
          </div>
        </form>
      </div>

      {/* Attachment Viewer Modal */}
      <AttachmentViewerModal
        isOpen={isViewerOpen}
        onClose={() => setIsViewerOpen(false)}
        attachmentUrl={attachment?.dataUrl}
        attachmentName={attachment?.name}
        attachmentType={attachment?.type}
        attachmentSize={attachment?.size}
        title="Factura Adjunta"
      />
    </div>
  );
};
