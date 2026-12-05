import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calculator, 
  Plus, 
  Trash2, 
  Users, 
  Package, 
  Wrench, 
  Check, 
  CreditCard, 
  Layers
} from 'lucide-react';
import { Client, InventoryProduct, PaymentMethod } from '@/src/types';
import { subscribeToClients } from '@/src/services/clientsService';
import { subscribeToProducts } from '@/src/services/inventoryService';
import { registerSale, SaleItemInput } from '@/src/services/salesService';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { formatMoney, getTodayDateString } from '@/src/utils/formatters';
import { calculateProfit, calculateProfitMargin, calculateBalance } from '@/src/utils/calculations';
import { AttachmentUploader } from '@/src/components/common/AttachmentUploader';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';
import { ProcessedAttachment } from '@/src/utils/fileAttachmentUtils';

interface SaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaleSuccess?: (result: any) => void;
  preselectedClientId?: string;
}

export const SaleModal: React.FC<SaleModalProps> = ({
  isOpen,
  onClose,
  onSaleSuccess,
  preselectedClientId
}) => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();

  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Client Selection Mode
  const [isNewClient, setIsNewClient] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState('');
  
  // New Client Form Fields
  const [newClientName, setNewClientName] = useState('');
  const [newClientNit, setNewClientNit] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');
  const [newClientCity, setNewClientCity] = useState('');

  // Sale General Info
  const [concept, setConcept] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [dueDate, setDueDate] = useState('');
  const [responsible, setResponsible] = useState(user?.displayName || 'Administrador');
  const [observations, setObservations] = useState('');

  // Items List
  const [items, setItems] = useState<SaleItemInput[]>([]);

  // Item Add Form State
  const [activeItemTab, setActiveItemTab] = useState<'product' | 'service'>('product');
  
  // Product Selector State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productQuantity, setProductQuantity] = useState<number>(1);
  const [customProductPrice, setCustomProductPrice] = useState<number | ''>('');

  // Service Selector State
  const [serviceName, setServiceName] = useState('');
  const [serviceCategory, setServiceCategory] = useState('Servicios');
  const [serviceQuantity, setServiceQuantity] = useState<number>(1);
  const [servicePrice, setServicePrice] = useState<number | ''>('');
  const [serviceCost, setServiceCost] = useState<number | ''>('');

  // Payment Options
  const [paymentStatus, setPaymentStatus] = useState<'PAGADA' | 'ABONO PARCIAL' | 'PENDIENTE'>('PAGADA');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [initialPaid, setInitialPaid] = useState<number | ''>('');
  const [paymentReference, setPaymentReference] = useState('');

  // Discounts & Taxes
  const [discountAmount, setDiscountAmount] = useState<number | ''>('');
  const [taxRate, setTaxRate] = useState<number>(0);
  const [attachment, setAttachment] = useState<ProcessedAttachment | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  useEffect(() => {
    const companyId = currentCompany?.id;
    const unsubClients = subscribeToClients(setClients, companyId);
    const unsubProducts = subscribeToProducts(setProducts, companyId);

    return () => {
      unsubClients();
      unsubProducts();
    };
  }, [currentCompany?.id, isOpen]);

  useEffect(() => {
    if (isOpen) {
      if (preselectedClientId) {
        setSelectedClientId(preselectedClientId);
        setIsNewClient(false);
      } else if (clients.length > 0 && !selectedClientId) {
        setSelectedClientId(clients[0].id);
      }
      setDate(getTodayDateString());
      setResponsible(user?.displayName || 'Administrador');
      if (!concept) {
        setConcept('Venta de Productos y Servicios');
      }
      setAttachment(null);
    }
  }, [isOpen, preselectedClientId, clients, user]);

  // Real-time calculations
  const subtotal = items.reduce((sum, it) => sum + (Number(it.total) || 0), 0);
  const totalCostsSum = items.reduce((sum, it) => sum + ((Number(it.unitCost) || 0) * (Number(it.quantity) || 1)), 0);
  const numDiscount = Number(discountAmount) || 0;
  const taxableBase = Math.max(0, subtotal - numDiscount);
  const taxAmount = (taxableBase * taxRate) / 100;
  const totalAmount = taxableBase + taxAmount;

  // Auto-fill initialPaid when payment status is PAGADA
  useEffect(() => {
    if (paymentStatus === 'PAGADA') {
      setInitialPaid(totalAmount);
    } else if (paymentStatus === 'PENDIENTE') {
      setInitialPaid(0);
    }
  }, [paymentStatus, totalAmount]);

  const numPaid = Number(initialPaid) || 0;
  const currentProfit = calculateProfit(taxableBase, totalCostsSum);
  const currentMargin = calculateProfitMargin(currentProfit, taxableBase);
  const currentBalance = calculateBalance(totalAmount, numPaid);

  if (!isOpen) return null;

  // Add Product Item
  const handleAddProduct = () => {
    if (!selectedProductId) {
      addToast('Selecciona un producto del catálogo', 'warning');
      return;
    }
    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    const unitPrice = customProductPrice !== '' ? Number(customProductPrice) : Number(product.salePrice) || 0;
    const qty = Number(productQuantity) || 1;

    if (unitPrice <= 0) {
      addToast('El precio del producto debe ser mayor a 0', 'warning');
      return;
    }

    if (qty > product.currentStock) {
      addToast(`Atención: El stock disponible (${product.currentStock}) es menor a la cantidad solicitada (${qty})`, 'warning');
    }

    const newItem: SaleItemInput = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      productId: product.id,
      name: product.name,
      sku: product.sku,
      unit: product.unit || 'UND',
      itemType: 'PRODUCTO',
      category: product.categoryName || product.category || 'General',
      quantity: qty,
      unitCost: product.averageCost || product.purchasePrice || 0,
      unitPrice: unitPrice,
      total: unitPrice * qty,
      deductInventory: true
    };

    setItems(prev => [...prev, newItem]);
    setSelectedProductId('');
    setCustomProductPrice('');
    setProductQuantity(1);
    addToast(`"${product.name}" agregado a la venta`, 'success');
  };

  // Add Service Item
  const handleAddService = () => {
    if (!serviceName.trim()) {
      addToast('Ingresa la descripción o nombre del servicio', 'warning');
      return;
    }
    const price = Number(servicePrice) || 0;
    const qty = Number(serviceQuantity) || 1;
    const cost = Number(serviceCost) || 0;

    if (price <= 0) {
      addToast('El precio cobrado por el servicio debe ser mayor a 0', 'warning');
      return;
    }

    const newItem: SaleItemInput = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: serviceName.trim(),
      itemType: 'SERVICIO',
      category: serviceCategory,
      unit: 'SRV',
      quantity: qty,
      unitCost: cost,
      unitPrice: price,
      total: price * qty,
      deductInventory: false
    };

    setItems(prev => [...prev, newItem]);
    setServiceName('');
    setServicePrice('');
    setServiceCost('');
    setServiceQuantity(1);
    addToast(`Servicio "${newItem.name}" agregado`, 'success');
  };

  // Remove Item
  const handleRemoveItem = (id?: string) => {
    setItems(prev => prev.filter(it => it.id !== id));
  };

  // Update item quantity
  const handleQuantityChange = (id?: string, newQty: number = 1) => {
    const validQty = Math.max(1, newQty);
    setItems(prev =>
      prev.map(it => {
        if (it.id === id) {
          return {
            ...it,
            quantity: validQty,
            total: (Number(it.unitPrice) || 0) * validQty
          };
        }
        return it;
      })
    );
  };

  // Submit Sale
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Client Validation
    if (isNewClient) {
      if (!newClientName.trim()) {
        addToast('Ingresa el nombre o razón social del nuevo cliente', 'warning');
        return;
      }
    } else {
      if (!selectedClientId) {
        addToast('Selecciona un cliente para la venta', 'warning');
        return;
      }
    }

    // Items Validation
    if (items.length === 0) {
      addToast('Debes agregar al menos un producto o servicio a la venta', 'warning');
      return;
    }

    if (totalAmount <= 0) {
      addToast('El monto total de la venta debe ser mayor a 0', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerSale({
        isNewClient,
        clientId: selectedClientId,
        newClient: isNewClient ? {
          name: newClientName.trim(),
          identification: newClientNit.trim(),
          phone: newClientPhone.trim(),
          email: newClientEmail.trim(),
          address: newClientAddress.trim(),
          city: newClientCity.trim()
        } : undefined,
        concept: concept.trim() || 'Venta de Productos y Servicios',
        date,
        dueDate: dueDate || undefined,
        responsible,
        observations,
        items,
        subtotal,
        totalAmount,
        taxAmount,
        paymentStatus,
        paymentMethod,
        initialPaid: numPaid,
        paymentReference,
        taxRate,
        discountAmount: numDiscount,
        attachmentUrl: attachment?.dataUrl,
        attachmentName: attachment?.name,
        attachmentType: attachment?.type,
        attachmentSize: attachment?.size,
        companyId: currentCompany?.id
      }, user?.displayName, currentCompany?.id);

      if (result.inventoryErrors && result.inventoryErrors.length > 0) {
        addToast(`Venta registrada con aviso de inventario: ${result.inventoryErrors[0]}`, 'warning');
      } else if (result.inventoryDeductedCount > 0) {
        addToast(`¡Venta registrada! Stock descontado en ${result.inventoryDeductedCount} producto(s).`, 'success');
      } else {
        addToast('¡Venta registrada con éxito!', 'success');
      }
      setItems([]);
      setSelectedProductId('');
      setCustomProductPrice('');
      setProductQuantity(1);
      if (onSaleSuccess) {
        onSaleSuccess(result);
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      addToast(err.message || 'Error al procesar la venta', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedClientObj = clients.find(c => c.id === selectedClientId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        
        {/* Header - identical style to ProjectModal */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              + Nueva Venta
            </h2>
            <p className="text-xs text-slate-500">
              Registra la venta directa de productos o servicios e información del cliente
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* 1. SECCIÓN CLIENTE */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/60 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Información del Cliente
              </div>

              {/* Selector de Modo de Cliente */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsNewClient(false)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    !isNewClient
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Cliente Existente
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewClient(true)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1 transition-colors ${
                    isNewClient
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Registrar Nuevo Cliente
                </button>
              </div>
            </div>

            {/* SI ES CLIENTE EXISTENTE */}
            {!isNewClient ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Cliente *
                    </label>
                    <select
                      value={selectedClientId}
                      onChange={e => setSelectedClientId(e.target.value)}
                      required
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="">-- Seleccionar cliente registrado --</option>
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.identification ? `(${c.identification})` : ''} {c.city ? `- ${c.city}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Concepto o Nombre de la Venta *
                    </label>
                    <input
                      type="text"
                      required
                      value={concept}
                      onChange={e => setConcept(e.target.value)}
                      placeholder="Ej. Venta de materiales publicitarios o insumos"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                {selectedClientObj && (
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {selectedClientObj.name}
                    </span>
                    {selectedClientObj.identification && (
                      <span>NIT/Cédula: <strong className="text-slate-800 dark:text-slate-200">{selectedClientObj.identification}</strong></span>
                    )}
                    {selectedClientObj.phone && (
                      <span>Teléfono: <strong className="text-slate-800 dark:text-slate-200">{selectedClientObj.phone}</strong></span>
                    )}
                    {selectedClientObj.email && (
                      <span>Correo: <strong className="text-slate-800 dark:text-slate-200">{selectedClientObj.email}</strong></span>
                    )}
                    {selectedClientObj.city && (
                      <span>Ciudad: <strong className="text-slate-800 dark:text-slate-200">{selectedClientObj.city}</strong></span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* SI ES REGISTRAR NUEVO CLIENTE DIRECTO */
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-blue-600" />
                  <span>
                    La información de este cliente se guardará automáticamente en tu directorio al completar la venta.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Nombre o Razón Social del Cliente *
                    </label>
                    <input
                      type="text"
                      required
                      value={newClientName}
                      onChange={e => setNewClientName(e.target.value)}
                      placeholder="Ej. Comercializadora ABC SAS o Carlos Pérez"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      NIT o Documento
                    </label>
                    <input
                      type="text"
                      value={newClientNit}
                      onChange={e => setNewClientNit(e.target.value)}
                      placeholder="Ej. 900.123.456-7"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Teléfono / Celular
                    </label>
                    <input
                      type="text"
                      value={newClientPhone}
                      onChange={e => setNewClientPhone(e.target.value)}
                      placeholder="Ej. 310 123 4567"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      value={newClientEmail}
                      onChange={e => setNewClientEmail(e.target.value)}
                      placeholder="cliente@empresa.com"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Ciudad
                    </label>
                    <input
                      type="text"
                      value={newClientCity}
                      onChange={e => setNewClientCity(e.target.value)}
                      placeholder="Ej. Bogotá, Medellín, Cali..."
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Concepto o Nombre de la Venta *
                    </label>
                    <input
                      type="text"
                      required
                      value={concept}
                      onChange={e => setConcept(e.target.value)}
                      placeholder="Ej. Venta de materiales publicitarios o insumos"
                      className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. SECCIÓN PRODUCTOS Y SERVICIOS */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/60 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Ítems de la Venta (Productos y Servicios)
              </div>

              {/* Selector Producto vs Servicio */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setActiveItemTab('product')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                    activeItemTab === 'product'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  Producto de Inventario
                </button>
                <button
                  type="button"
                  onClick={() => setActiveItemTab('service')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                    activeItemTab === 'service'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Servicio
                </button>
              </div>
            </div>

            {/* CAJA DE ADICIÓN DE ITEM */}
            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-4">
              {activeItemTab === 'product' ? (
                /* AGREGAR PRODUCTO */
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Producto de Inventario
                    </label>
                    <select
                      value={selectedProductId}
                      onChange={e => {
                        setSelectedProductId(e.target.value);
                        const p = products.find(prod => prod.id === e.target.value);
                        if (p) setCustomProductPrice(p.salePrice || '');
                      }}
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="">-- Seleccionar producto --</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} [{p.sku}] - Stock: {p.currentStock} {p.unit} - {formatMoney(p.salePrice)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Cantidad
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={productQuantity}
                      onChange={e => setProductQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-center font-mono"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Precio Unitario ($)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={customProductPrice}
                        onChange={e => setCustomProductPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="0"
                        className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddProduct}
                      className="w-full py-2 px-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Agregar
                    </button>
                  </div>
                </div>
              ) : (
                /* AGREGAR SERVICIO */
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Nombre del Servicio *
                    </label>
                    <input
                      type="text"
                      value={serviceName}
                      onChange={e => setServiceName(e.target.value)}
                      placeholder="Ej. Instalación, Diseño, Impresión..."
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Categoría
                    </label>
                    <select
                      value={serviceCategory}
                      onChange={e => setServiceCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="Diseño Gráfico">Diseño Gráfico</option>
                      <option value="Impresión Publicitaria">Impresión Publicitaria</option>
                      <option value="Instalación y Montaje">Instalación y Montaje</option>
                      <option value="Mano de Obra">Mano de Obra</option>
                      <option value="Consultoría / Asesoría">Consultoría / Asesoría</option>
                      <option value="Mantenimiento">Mantenimiento</option>
                      <option value="Transporte y Envíos">Transporte y Envíos</option>
                      <option value="Otros Servicios">Otros Servicios</option>
                    </select>
                  </div>

                  <div className="md:col-span-1">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Cant.
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={serviceQuantity}
                      onChange={e => setServiceQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full px-2 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white text-center font-mono"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Precio Cobrado
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-2 text-slate-400 font-mono text-sm">$</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={servicePrice}
                        onChange={e => setServicePrice(e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="0"
                        className="w-full pl-6 pr-2 py-2 text-sm font-mono font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddService}
                      className="w-full py-2 px-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Agregar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* TABLA DE ÍTEMS AGREGADOS */}
            {items.length === 0 ? (
              <div className="text-center py-8 px-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/40">
                <Package className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No hay productos ni servicios en la venta
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Usa los campos superiores para seleccionar productos del inventario o detallar servicios prestados.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold uppercase">
                      <th className="py-2.5 px-3">Tipo</th>
                      <th className="py-2.5 px-3">Ítem / Concepto</th>
                      <th className="py-2.5 px-3 text-center w-24">Cant.</th>
                      <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-center w-12">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((it, idx) => (
                      <tr key={it.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {it.itemType === 'PRODUCTO' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              <Package className="w-3 h-3" /> Producto
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                              <Wrench className="w-3 h-3" /> Servicio
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            {it.name}
                          </span>
                          <span className="text-xs text-slate-500">
                            {it.sku ? `SKU: ${it.sku} · ` : ''}{it.category || ''}
                            {it.deductInventory && ' · Descuenta stock'}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            min="1"
                            value={it.quantity}
                            onChange={e => handleQuantityChange(it.id, parseInt(e.target.value) || 1)}
                            className="w-16 py-1 px-1.5 text-xs text-center border border-slate-300 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                          {formatMoney(it.unitPrice)}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatMoney(it.total)}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(it.id)}
                            className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            title="Eliminar ítem"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3. PARÁMETROS FINANCIEROS Y DE PAGO - Estilo idéntico a ProjectModal */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Parámetros Financieros y Liquidación (COP)
            </div>

            {/* Configuración de Pago y Fechas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Modalidad de Liquidación *
                </label>
                <div className="grid grid-cols-3 gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-300 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setPaymentStatus('PAGADA')}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      paymentStatus === 'PAGADA'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Contado
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentStatus('ABONO PARCIAL')}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      paymentStatus === 'ABONO PARCIAL'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Abono
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentStatus('PENDIENTE')}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      paymentStatus === 'PENDIENTE'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Crédito
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Método de Pago
                </label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 font-medium"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia">Transferencia Bancaria</option>
                  <option value="PSE">PSE</option>
                  <option value="Tarjeta">Tarjeta Débito / Crédito</option>
                  <option value="Otro">Otro Medio</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  {paymentStatus === 'PAGADA' ? 'Monto Pagado Recibido *' : 'Abono Inicial Recibido *'}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    max={totalAmount}
                    disabled={paymentStatus === 'PAGADA' || paymentStatus === 'PENDIENTE'}
                    value={initialPaid}
                    onChange={e => setInitialPaid(e.target.value ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 disabled:opacity-75"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Fecha de la Venta *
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
                  Plazo / Vencimiento
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Descuento Comercial ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="0"
                    value={discountAmount}
                    onChange={e => setDiscountAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Impuesto (IVA)
                </label>
                <select
                  value={taxRate}
                  onChange={e => setTaxRate(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 font-medium"
                >
                  <option value={0}>0% (Sin IVA)</option>
                  <option value={19}>19% (IVA General)</option>
                  <option value={5}>5% (IVA Reducido)</option>
                </select>
              </div>
            </div>

            {/* Real-time calculated indicators banner - Estilo exacto de ProjectModal */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-slate-700/60">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Subtotal Ítems
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(subtotal)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Base neta de productos y servicios
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Ganancia Estimada
                </span>
                <span className={`text-base font-bold font-mono tabular-nums ${currentProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                  {formatMoney(currentProfit)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Margen: <strong className="text-blue-600 dark:text-blue-400">{currentMargin}%</strong>
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Total de la Venta
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {formatMoney(totalAmount)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {taxRate > 0 ? `Incluye IVA (${formatMoney(taxAmount)})` : 'Sin impuestos adicionales'}
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Saldo Pendiente
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(currentBalance)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Total venta - Abonos recibidos
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Observaciones comerciales o notas internas
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={e => setObservations(e.target.value)}
              placeholder="Notas comerciales, condiciones de entrega, garantía o referencias del pago..."
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* File Attachment Uploader for Sales / Payment Proof / Invoice */}
          <div>
            <AttachmentUploader
              label="Adjuntar Comprobante de Pago o Factura (PDF o Imagen JPG/PNG)"
              helperText="Adjunta el comprobante de transferencia bancaria, recibo de caja firmado, captura de pago o factura emitida."
              attachmentUrl={attachment?.dataUrl}
              attachmentName={attachment?.name}
              attachmentType={attachment?.type}
              attachmentSize={attachment?.size}
              onAttachmentChange={setAttachment}
              onViewAttachment={() => setIsViewerOpen(true)}
            />
          </div>

          {/* Action buttons - Estilo idéntico a ProjectModal */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {items.length} {items.length === 1 ? 'ítem agregado' : 'ítems agregados'} · Total:{' '}
              <strong className="text-slate-900 dark:text-white font-mono font-bold text-sm">
                {formatMoney(totalAmount)}
              </strong>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting || items.length === 0}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
              >
                {isSubmitting ? 'Guardando...' : 'Crear Venta'}
              </button>
            </div>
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
        title="Comprobante / Factura de Venta Adjunta"
      />
    </div>
  );
};
