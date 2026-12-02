export type UserRole = 'ADMINISTRADOR' | 'GERENTE' | 'VENDEDOR' | 'OPERATIVO' | 'CONTADOR';

export type DefaultCompanyRole = 'ADMINISTRADOR' | 'FINANCIERO' | 'GESTOR_PROYECTOS' | 'VENDEDOR' | 'COLABORADOR';
export type CompanyRole = DefaultCompanyRole | string;

export interface RoleModulePermissions {
  dashboard: boolean;
  projects: boolean;
  clients: boolean;
  invoices: boolean;
  payments: boolean;
  expenses: boolean;
  monthlyExpenses: boolean;
  inventory: boolean;
  balance: boolean;
  reports: boolean;
  settings: boolean;
}

export interface RoleActionPermissions {
  // Proyectos
  createProjects: boolean;
  editProjects: boolean;
  deleteProjects: boolean;
  changeProjectStatus: boolean;
  viewProjectFinances: boolean;
  
  // Facturación y Pagos
  createInvoices: boolean;
  editInvoices: boolean;
  deleteInvoices: boolean;
  createPayments: boolean;
  deletePayments: boolean;
  
  // Costos y Gastos
  createExpenses: boolean;
  deleteExpenses: boolean;
  
  // Inventario y Bodegas
  adjustInventory: boolean;
  createPurchases: boolean;
  manageWarehouses: boolean;
  
  // Clientes
  createClients: boolean;
  editClients: boolean;
  deleteClients: boolean;
  
  // Equipo y Configuración
  inviteMembers: boolean;
  editMemberRoles: boolean;
  removeMembers: boolean;
  manageCompanySettings: boolean;
}

export interface RolePermissions {
  modules: RoleModulePermissions;
  actions: RoleActionPermissions;
}

export interface CompanyRoleConfig {
  id: string;
  name: string;
  description: string;
  color: string;
  isSystem?: boolean;
  isDefault?: boolean;
  permissions: RolePermissions;
  createdAt: string;
  updatedAt: string;
}

export type PlatformRole = 'SUPERADMIN_GLOBAL' | 'USER';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole | CompanyRole;
  platformRole?: PlatformRole;
  currentCompanyId?: string;
  isSuperAdmin?: boolean;
  photoURL?: string;
  createdAt?: string;
  updatedAt?: string;
}

// -------------------------------------------------------------------
// MULTI-TENANT SAAS SCHEMAS & INTERFACES
// -------------------------------------------------------------------

export type PlanId = 'plan-essential' | 'plan-business' | 'plan-enterprise';

export type SubscriptionStatus = 
  | 'trialing' 
  | 'active' 
  | 'past_due' 
  | 'suspended' 
  | 'canceled' 
  | 'expired';

export type CompanyStatus = 'active' | 'suspended' | 'trialing' | 'expired';

export interface Company {
  id: string;
  name: string;
  taxId?: string; // NIT o Cédula
  country: string;
  phone?: string;
  email: string;
  ownerUid: string;
  planId: PlanId;
  status: CompanyStatus;
  logoUrl?: string;
  address?: string;
  city?: string;
  website?: string;
  trialDays?: number; // Periodo de prueba gratuito (15 días)
  trialEndsAt?: string; // Fecha y hora ISO exacta en que expira la prueba
  createdAt: string;
  updatedAt: string;
}

export interface Membership {
  id: string; // `${uid}_${companyId}`
  companyId: string;
  companyName?: string;
  uid: string;
  email: string;
  displayName: string;
  role: CompanyRole;
  status: 'active' | 'inactive';
  joinedAt: string;
  updatedAt?: string;
}

export type AppModuleId = 
  | 'dashboard'
  | 'projects'
  | 'sales'
  | 'clients'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'monthly-expenses'
  | 'balance'
  | 'reports'
  | 'inventory'
  | 'settings'
  | 'settings-advanced';

export interface Plan {
  planId: PlanId;
  name: string;
  description: string;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  billingInterval: 'monthly' | 'yearly';
  enabledModules: AppModuleId[];
  maxUsers: number;
  maxCompanies: number;
  features: string[];
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Subscription {
  id: string;
  companyId: string;
  planId: PlanId;
  status: SubscriptionStatus;
  billingInterval: 'monthly' | 'yearly';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  provider: 'wompi' | 'manual' | 'free_trial';
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  autoRenew?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Invitation {
  id: string;
  companyId: string;
  companyName: string;
  email: string;
  role: CompanyRole;
  token: string;
  status: 'pending' | 'accepted' | 'expired' | 'canceled';
  invitedBy: string;
  invitedByName?: string;
  createdAt: string;
  expiresAt: string;
}

export interface AuditLog {
  id: string;
  companyId?: string;
  companyName?: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  resource: string;
  details: string;
  result: 'success' | 'failure';
  createdAt: string;
}

// -------------------------------------------------------------------
// OPERATIONAL ENTITIES (EXTENDED WITH companyId)
// -------------------------------------------------------------------

export interface Client {
  id: string;
  companyId?: string;
  name: string;
  identification?: string; // NIT o Cédula
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  city?: string;
  observations?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatusCategory = 'in_progress' | 'completed' | 'canceled';

export interface ProjectCustomStatus {
  id: string;
  name: string;
  color: string;
  category: ProjectStatusCategory;
  order: number;
  description?: string;
  isDefault?: boolean;
}

export type ProjectStatus = 
  | 'DISEÑO'
  | 'PRODUCCIÓN'
  | 'INSTALACIÓN'
  | 'REVISIÓN'
  | 'TERMINADO'
  | 'ENTREGADO'
  | 'CANCELADO'
  | (string & {});

export interface Project {
  id: string;
  companyId?: string;
  type?: 'project' | 'sale';
  date: string; // ISO date string YYYY-MM-DD
  name: string;
  clientId: string;
  clientName?: string;
  description?: string;
  invoiceValue: number;
  totalCosts: number;
  totalPaid: number;
  balance: number;
  profit: number;
  profitMargin: number; // percentage (profit / invoiceValue * 100)
  deliveryDate?: string;
  status: ProjectStatus;
  responsible?: string;
  observations?: string;
  items?: InvoiceItem[];
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export type InvoiceStatus = 'PENDIENTE' | 'ABONO PARCIAL' | 'PAGADA' | 'VENCIDA';

export interface InvoiceItem {
  id: string;
  itemType?: 'PRODUCTO' | 'SERVICIO' | 'OTRO';
  productId?: string;
  name?: string;
  productName: string;
  sku?: string;
  category?: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  total: number;
  deductInventory?: boolean;
}

export interface Invoice {
  id: string;
  companyId?: string;
  invoiceNumber: string;
  projectId: string;
  projectName?: string;
  clientId: string;
  clientName?: string;
  date: string;
  dueDate: string;
  value: number;
  totalPaid: number;
  balance: number;
  status: InvoiceStatus;
  items?: InvoiceItem[];
  inventoryDeducted?: boolean;
  paymentMethod?: PaymentMethod;
  observations?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'Efectivo' | 'Transferencia' | 'PSE' | 'Tarjeta' | 'Otro';

export interface Payment {
  id: string;
  companyId?: string;
  projectId: string;
  projectName?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  clientId: string;
  clientName?: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  observations?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  createdAt: string;
  createdBy?: string;
}

export type ExpenseCategory = 
  | 'Materiales'
  | 'Mano de obra'
  | 'Transporte'
  | 'Instalación'
  | 'Publicidad'
  | 'Proveedores'
  | 'Software'
  | 'Servicios'
  | 'Administrativos'
  | 'Otros';

export interface Expense {
  id: string;
  companyId?: string;
  projectId: string;
  projectName?: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  provider?: string;
  amount: number;
  paymentMethod?: string;
  observations?: string;
  createdAt: string;
  createdBy?: string;
}

export interface ActivityLog {
  id: string;
  companyId?: string;
  projectId?: string;
  projectName?: string;
  action: string;
  details?: string;
  user: string;
  createdAt: string; // ISO String
}

export interface CompanySettings {
  id: string;
  companyId?: string;
  companyName: string;
  nit?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  city?: string;
  website?: string;
  logo?: string;
  logoType?: 'custom' | 'vector_dh';
  tagline?: string;
  primaryColor?: string;
  secondaryColor?: string;
  sidebarColor?: string;
  projectStatuses?: ProjectCustomStatus[];
  currency: string;
  updatedAt: string;
}

export type DatePeriodFilter = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all' | 'custom';

export type MonthlyExpenseCategory =
  | 'Arriendo / Local'
  | 'Servicios Públicos'
  | 'Nómina / Sueldos'
  | 'Seguridad Social'
  | 'Software / Licencias'
  | 'Internet / Telefonía'
  | 'Honorarios Contables / Legal'
  | 'Mantenimiento / Equipos'
  | 'Publicidad / Marketing'
  | 'Impuestos / Bancarios'
  | 'Aseo / Cafetería'
  | 'Otros Operativos';

export type MonthlyExpenseStatus = 'PENDIENTE' | 'PAGADO' | 'VENCIDO';

export interface MonthlyExpense {
  id: string;
  companyId?: string;
  name: string;
  category: MonthlyExpenseCategory;
  provider?: string;
  monthYear: string; // "YYYY-MM", ej. "2026-10"
  dueDate: string; // "YYYY-MM-DD"
  amount: number;
  status: MonthlyExpenseStatus;
  isRecurring: boolean;
  recurringDay?: number;
  
  // Datos al realizar el pago
  paidDate?: string;
  paidAmount?: number;
  paymentMethod?: string;
  paymentReference?: string;
  
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface MonthlyExpenseTemplate {
  id: string;
  companyId?: string;
  name: string;
  category: MonthlyExpenseCategory;
  provider?: string;
  defaultAmount: number;
  dueDay: number; // Día del mes (1 al 31)
  notes?: string;
  active: boolean;
}

// -------------------------------------------------------------------
// INVENTORY MODULE INTERFACES & SCHEMAS (MULTI-TENANT SAAS)
// -------------------------------------------------------------------

export type ProductType = 
  | 'COMERCIALIZABLE'
  | 'MATERIA_PRIMA'
  | 'INSUMO'
  | 'PRODUCTO_TERMINADO';

export type ProductUnit = 
  | 'Unidad'
  | 'Unidades'
  | 'Metro'
  | 'Metros'
  | 'M2'
  | 'Kg'
  | 'Litro'
  | 'Litros'
  | 'Galón'
  | 'Rollo'
  | 'Rollos'
  | 'Paquete'
  | 'Caja'
  | 'Pliego'
  | 'Lámina'
  | 'Láminas'
  | 'Kit';

export type ProductStatus = 'ACTIVO' | 'INACTIVO';

export interface InventoryCategory {
  id: string;
  companyId: string;
  name: string;
  description?: string;
  color?: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InventoryWarehouse {
  id: string;
  companyId: string;
  code: string;
  name: string;
  address?: string;
  city?: string;
  isDefault: boolean;
  active: boolean;
  createdAt: string;
}

export interface InventoryProduct {
  id: string;
  companyId: string;
  sku: string; // Referencia interna única por empresa
  barcode?: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  category?: string; // Compatibilidad heredada
  costPrice?: number; // Compatibilidad heredada
  location?: string;  // Compatibilidad heredada
  supplier?: string;  // Compatibilidad heredada
  type: ProductType;
  unit: ProductUnit;
  purchasePrice: number; // Último precio de compra pactado
  averageCost: number;   // Costo Promedio Ponderado (CPP)
  salePrice: number;     // Precio de venta sugerido
  minStock: number;      // Nivel de stock mínimo para alertas
  currentStock: number;  // Existencia física real actual
  reservedStock: number; // Unidades reservadas o comprometidas
  availableStock: number;// currentStock - reservedStock
  warehouseId?: string;  // Bodega o ubicación asignada
  warehouseName?: string;
  status: ProductStatus;
  imageUrl?: string;
  initialStock?: number; // Para registro de inventario inicial
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  minStock: number;
  costPrice: number;
  salePrice: number;
  location?: string;
  supplier?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export type InventoryMovementType = 
  | 'ENTRADA_COMPRA'
  | 'SALIDA_VENTA'
  | 'CONSUMO_PROYECTO'
  | 'DEVOLUCION_CLIENTE'
  | 'DEVOLUCION_PROVEEDOR'
  | 'AJUSTE_POSITIVO'
  | 'AJUSTE_NEGATIVO'
  | 'TRANSFERENCIA_BODEGA'
  | 'REVERSION_MOVIMIENTO';

export type InventoryMovementStatus = 'CONFIRMADO' | 'REVERTIDO';

export interface InventoryMovement {
  id: string;
  companyId: string;
  productId: string;
  productName: string;
  sku: string;
  type: InventoryMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  previousStock: number;
  newStock: number;
  date: string; // ISO string o YYYY-MM-DD
  userId: string;
  userName: string;
  reason: string;
  documentRef?: string; // Número de factura, orden de compra o proyecto
  attachmentUrl?: string; // Archivo PDF o imagen JPEG adjunto (Base64 Data URL)
  attachmentName?: string; // Nombre original del documento adjunto
  attachmentType?: string; // MIME type (application/pdf, image/jpeg, etc.)
  attachmentSize?: number; // Tamaño en bytes
  projectId?: string;
  projectName?: string;
  invoiceId?: string;
  purchaseOrderId?: string;
  originWarehouseId?: string;
  destinationWarehouseId?: string;
  status: InventoryMovementStatus;
  isReverted?: boolean;
  revertedByMovementId?: string;
  revertedMovementId?: string; // Si este movimiento es la reversión de otro
  idempotencyKey?: string;
  createdAt: string;
}

export type SupplierStatus = 'ACTIVO' | 'INACTIVO';

export interface InventorySupplier {
  id: string;
  companyId: string;
  name: string; // Razón social
  taxId?: string; // NIT o Cédula
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  notes?: string;
  status: SupplierStatus;
  createdAt: string;
  updatedAt?: string;
}

export type PurchaseOrderStatus = 
  | 'BORRADOR'
  | 'PENDIENTE'
  | 'PARCIALMENTE_RECIBIDO'
  | 'RECIBIDO'
  | 'CANCELADO';

export interface PurchaseOrderItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unit: ProductUnit;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
  subtotal: number;
  taxRate?: number; // Porcentaje de IVA, ej: 19 o 0
  taxAmount?: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  companyId: string;
  orderNumber: string; // ej: OC-2026-001
  supplierId: string;
  supplierName: string;
  date: string;
  expectedDeliveryDate?: string;
  items: PurchaseOrderItem[];
  subtotal: number;
  taxTotal: number;
  discountTotal?: number;
  total: number;
  status: PurchaseOrderStatus;
  warehouseId?: string;
  warehouseName?: string;
  notes?: string;
  receivedAt?: string;
  receivedBy?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryPlanPermissions {
  allowPurchases: boolean;
  allowSuppliers: boolean;
  allowProjectConsumption: boolean;
  allowValuationReports: boolean;
  allowMultiWarehouse: boolean;
  allowWarehouseTransfers: boolean;
  allowAdvancedAudit: boolean;
  maxWarehouses: number;
}

