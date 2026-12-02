import { doc, setDoc } from 'firebase/firestore';
import { db, auth } from '@/src/config/firebase';
import { 
  Client, 
  Project, 
  Invoice, 
  Payment, 
  InvoiceItem, 
  PaymentMethod,
  ProjectStatus 
} from '@/src/types';
import { createClient, getClients } from './clientsService';
import { createProject } from './projectsService';
import { createInvoice } from './invoicesService';
import { createPayment } from './paymentsService';
import { deductInventoryForInvoice } from './inventoryService';
import { logActivity } from './activityService';

export interface SaleItemInput {
  id?: string;
  itemType: 'PRODUCTO' | 'SERVICIO' | 'OTRO';
  productId?: string;
  name: string;
  sku?: string;
  category?: string;
  unit?: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  total: number;
  deductInventory?: boolean;
}

export interface NewClientInput {
  name: string;
  identification?: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  city?: string;
  observations?: string;
}

export interface RegisterSaleInput {
  companyId?: string;
  
  // Client mode: either existing or new
  isNewClient: boolean;
  clientId?: string;
  newClient?: NewClientInput;
  
  // General Sale info
  concept: string; // e.g. "Venta de Productos y Servicios"
  date: string;
  dueDate?: string;
  
  // Line items
  items: SaleItemInput[];
  
  // Financial totals
  subtotal: number;
  discountAmount?: number;
  taxRate?: number;
  taxAmount?: number;
  totalAmount: number;
  
  // Payment
  paymentStatus: 'PAGADA' | 'ABONO PARCIAL' | 'PENDIENTE';
  initialPaid: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  
  // Additional details
  observations?: string;
  responsible?: string;
  
  // Attachments (PDF, JPG, PNG)
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
}

export interface RegisterSaleResult {
  success: boolean;
  projectId: string;
  invoiceId: string;
  clientId: string;
  clientName: string;
  totalAmount: number;
  totalPaid: number;
  balance: number;
  inventoryDeductedCount: number;
  inventoryErrors: string[];
}

export async function registerSale(
  input: RegisterSaleInput,
  userName: string = 'Administrador',
  companyId?: string
): Promise<RegisterSaleResult> {
  const activeCompanyId = companyId || input.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  if (!input.items || input.items.length === 0) {
    throw new Error('Debes agregar al menos un producto o servicio a la venta.');
  }

  // 1. Resolve or create client
  let clientId = input.clientId || '';
  let clientName = '';

  if (input.isNewClient && input.newClient) {
    if (!input.newClient.name.trim()) {
      throw new Error('El nombre o razón social del nuevo cliente es obligatorio.');
    }

    clientId = await createClient({
      companyId: activeCompanyId,
      name: input.newClient.name.trim(),
      identification: input.newClient.identification?.trim() || '',
      contactName: input.newClient.contactName?.trim() || '',
      phone: input.newClient.phone?.trim() || '',
      whatsapp: input.newClient.whatsapp?.trim() || '',
      email: input.newClient.email?.trim() || '',
      address: input.newClient.address?.trim() || '',
      city: input.newClient.city?.trim() || '',
      observations: input.newClient.observations || 'Cliente registrado desde Nueva Venta'
    }, userName, activeCompanyId);

    clientName = input.newClient.name.trim();
  } else {
    if (!clientId) {
      throw new Error('Por favor selecciona un cliente para la venta.');
    }
    const allClients = await getClients(activeCompanyId);
    const existing = allClients.find(c => c.id === clientId);
    clientName = existing ? existing.name : 'Cliente Registrado';
  }

  // 2. Format invoice items
  const invoiceItems: InvoiceItem[] = input.items.map(item => ({
    id: item.id || `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    itemType: item.itemType,
    productId: item.productId,
    productName: item.name,
    sku: item.sku || '',
    category: item.category || '',
    description: item.description || '',
    quantity: Number(item.quantity) || 1,
    unitPrice: Number(item.unitPrice) || 0,
    unitCost: Number(item.unitCost) || 0,
    total: Number(item.total) || 0,
    deductInventory: item.deductInventory ?? (item.itemType === 'PRODUCTO' && !!item.productId)
  }));

  const totalValue = Number(input.totalAmount) || 0;
  const initialPaid = input.paymentStatus === 'PENDIENTE' ? 0 : Number(input.initialPaid) || 0;
  const balance = Math.max(0, totalValue - initialPaid);
  
  // Calculate total costs for profit metrics
  const totalCosts = input.items.reduce((sum, it) => sum + ((Number(it.unitCost) || 0) * (Number(it.quantity) || 1)), 0);

  // Status for commercial record
  let projectStatus: ProjectStatus = 'TERMINADO';
  if (input.paymentStatus === 'PAGADA') {
    projectStatus = 'ENTREGADO';
  } else if (input.paymentStatus === 'ABONO PARCIAL') {
    projectStatus = 'TERMINADO';
  } else {
    projectStatus = 'TERMINADO';
  }

  const saleConcept = input.concept?.trim() || `Venta - ${clientName}`;
  const now = new Date().toISOString();
  const todayStr = input.date || now.split('T')[0];
  const dueDateStr = input.dueDate || todayStr;

  // 3. Create Commercial Project Record (tagged as sale)
  const projectId = await createProject({
    companyId: activeCompanyId,
    type: 'sale',
    name: saleConcept,
    clientId,
    clientName,
    date: todayStr,
    deliveryDate: dueDateStr,
    description: `Venta registrada de ${input.items.length} ${input.items.length === 1 ? 'ítem' : 'ítems'} (Productos / Servicios).`,
    invoiceValue: totalValue,
    totalCosts,
    initialPaid,
    status: projectStatus,
    responsible: input.responsible || userName,
    observations: input.observations || '',
    items: invoiceItems,
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize
  }, userName, activeCompanyId);

  // 4. Create Invoice
  const invoiceNumber = `VEN-${Math.floor(1000 + Math.random() * 9000)}`;
  const hasInventoryDeduction = invoiceItems.some(it => it.deductInventory && it.productId);

  const invoiceId = await createInvoice({
    companyId: activeCompanyId,
    invoiceNumber,
    projectId,
    projectName: saleConcept,
    clientId,
    clientName,
    date: todayStr,
    dueDate: dueDateStr,
    value: totalValue,
    observations: input.observations || `Factura de venta directa (${input.paymentMethod})`,
    items: invoiceItems,
    inventoryDeducted: hasInventoryDeduction,
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize
  }, userName, activeCompanyId);

  // 5. If initial payment was made, record payment
  if (initialPaid > 0) {
    await createPayment({
      companyId: activeCompanyId,
      projectId,
      projectName: saleConcept,
      invoiceId,
      invoiceNumber,
      clientId,
      clientName,
      date: todayStr,
      amount: initialPaid,
      method: input.paymentMethod || 'Efectivo',
      reference: input.paymentReference || 'Pago en registro de venta',
      observations: input.paymentStatus === 'PAGADA' ? 'Pago completo de la venta' : 'Abono inicial de la venta',
      attachmentUrl: input.attachmentUrl,
      attachmentName: input.attachmentName,
      attachmentType: input.attachmentType,
      attachmentSize: input.attachmentSize
    }, userName, activeCompanyId);
  }

  // 6. Deduct inventory if items require it
  let inventoryDeductedCount = 0;
  const inventoryErrors: string[] = [];

  if (hasInventoryDeduction) {
    try {
      const deductionRes = await deductInventoryForInvoice(
        invoiceId,
        invoiceNumber,
        invoiceItems,
        userName,
        activeCompanyId
      );
      inventoryDeductedCount = deductionRes.deductedCount;
      if (deductionRes.errors && deductionRes.errors.length > 0) {
        inventoryErrors.push(...deductionRes.errors);
      }
    } catch (err: any) {
      console.warn('Inventory deduction warning during sale:', err);
      inventoryErrors.push(err.message || 'Error descontando inventario');
    }
  }

  // 7. Log Activity
  await logActivity(
    'Venta registrada',
    `Venta ${invoiceNumber} por $${totalValue.toLocaleString()} al cliente ${clientName}. ${initialPaid >= totalValue ? 'Pagada totalmente.' : `Abonado: $${initialPaid.toLocaleString()}`}`,
    projectId,
    saleConcept,
    userName
  );

  return {
    success: true,
    projectId,
    invoiceId,
    clientId,
    clientName,
    totalAmount: totalValue,
    totalPaid: initialPaid,
    balance,
    inventoryDeductedCount,
    inventoryErrors
  };
}
