import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
} from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { PlanId } from '@/src/types';
import {
  DEFAULT_PLANS,
  getLocalPlans,
  logAuditEvent,
  updateCompanyStatusAndPlan,
  extendCompanyTrial
} from '@/src/services/saasService';

// -------------------------------------------------------------------
// INTERFACES DE PLATAFORMA NOVA (100% AISLADAS DE CLIENTES)
// -------------------------------------------------------------------

export type PlatformBillingCadence = 'monthly' | 'yearly';
export type PlatformSaleType = 'new_subscription' | 'renewal' | 'upgrade';
export type PlatformSalesChannel = 'self_service' | 'whatsapp_sales' | 'enterprise_rep';
export type PlatformPaymentMethod = 'bancolombia' | 'nequi' | 'pse' | 'wompi_card' | 'wire' | 'cash';
export type PlatformPaymentStatus = 'approved' | 'pending' | 'declined';
export type PlatformInvoiceStatus = 'paid' | 'pending' | 'overdue' | 'void';
export type PlatformExpenseCategory =
  | 'cloud_infrastructure'
  | 'domains_hosting'
  | 'payment_gateway_fees'
  | 'dev_payroll'
  | 'marketing'
  | 'support_ops'
  | 'other';

export interface NovaPlatformSale {
  id: string;
  companyId: string;
  companyName: string;
  companyEmail?: string;
  planId: PlanId;
  planName: string;
  amountCOP: number;
  discountCOP?: number;
  billingCadence: PlatformBillingCadence;
  saleType: PlatformSaleType;
  salesChannel: PlatformSalesChannel;
  paymentMethod?: PlatformPaymentMethod;
  promoCodeApplied?: string;
  notes?: string;
  invoiceId?: string;
  paymentId?: string;
  createdBy: string;
  createdAt: string;
}

export interface NovaPlatformPayment {
  id: string;
  companyId: string;
  companyName: string;
  companyEmail?: string;
  planId?: PlanId;
  subscriptionId?: string;
  saleId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  amountPaidCOP: number;
  gatewayTransactionId?: string;
  paymentMethod: PlatformPaymentMethod;
  paymentStatus: PlatformPaymentStatus;
  notes?: string;
  receivedAt: string;
  createdBy: string;
  createdAt: string;
}

export interface NovaPlatformInvoice {
  id: string;
  invoiceNumber: string;
  companyId: string;
  legalNameCustomer: string;
  taxIdCustomer?: string;
  emailCustomer?: string;
  planId: PlanId;
  planName: string;
  billingCadence: PlatformBillingCadence;
  concept: string;
  subtotalCOP: number;
  taxRatePercent: number;
  taxIVACOP: number;
  totalCOP: number;
  status: PlatformInvoiceStatus;
  issuedAt: string;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: PlatformPaymentMethod;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface NovaPlatformExpense {
  id: string;
  expenseCategory: PlatformExpenseCategory;
  providerName: string;
  concept: string;
  amountCOP: number;
  currencyOriginal: 'COP' | 'USD';
  amountOriginal?: number;
  exchangeRateTRM?: number;
  isRecurring?: boolean;
  paidAt: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface NovaPlatformSettings {
  id: string;
  defaultTrialDays: number;
  platformSupportEmail: string;
  platformSupportWhatsapp: string;
  platformName: string;
  platformLegalName: string;
  platformTaxId: string;
  platformAddress: string;
  platformBankInfo: string;
  requireApprovalForNewCompanies: boolean;
  enforceStrictTenantIsolation: boolean;
  currencyPrimary: 'COP' | 'USD';
  wompiSandboxMode: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export const DEFAULT_PLATFORM_SETTINGS: NovaPlatformSettings = {
  id: 'global_config',
  defaultTrialDays: 15,
  platformSupportEmail: 'comercial@novasuite.com.co',
  platformSupportWhatsapp: '+57 310 456 7890',
  platformName: 'NOVA BUSINESS SUITE',
  platformLegalName: 'NOVA DIGITAL HOME S.A.S.',
  platformTaxId: '901.458.789-2',
  platformAddress: 'Medellín / Bogotá, Colombia · https://novasuite.com.co',
  platformBankInfo: 'Bancolombia Cuenta de Ahorros · Nequi / PSE disponible',
  requireApprovalForNewCompanies: false,
  enforceStrictTenantIsolation: true,
  currencyPrimary: 'COP',
  wompiSandboxMode: true,
  updatedAt: new Date().toISOString()
};

// Local cache keys
const LOCAL_SALES_KEY = 'nova_platform_sales_cache';
const LOCAL_PAYMENTS_KEY = 'nova_platform_payments_cache';
const LOCAL_INVOICES_KEY = 'nova_platform_invoices_cache';
const LOCAL_EXPENSES_KEY = 'nova_platform_expenses_cache';
const LOCAL_SETTINGS_KEY = 'nova_platform_settings_cache';

export const PAYMENT_METHOD_LABELS: Record<PlatformPaymentMethod, string> = {
  bancolombia: 'Transferencia Bancolombia',
  nequi: 'Nequi / Daviplata',
  pse: 'PSE',
  wompi_card: 'Wompi / Tarjeta',
  wire: 'Transferencia Bancaria',
  cash: 'Efectivo'
};

export const SALE_TYPE_LABELS: Record<PlatformSaleType, string> = {
  new_subscription: 'Nueva Suscripción',
  renewal: 'Renovación',
  upgrade: 'Upgrade de Plan'
};

export const EXPENSE_CATEGORY_LABELS: Record<PlatformExpenseCategory, string> = {
  cloud_infrastructure: 'Infraestructura Cloud / Firebase',
  domains_hosting: 'Dominios, SSL y Hostinger',
  payment_gateway_fees: 'Comisiones Pasarela de Pagos',
  dev_payroll: 'Desarrollo e Ingeniería',
  marketing: 'Marketing y Publicidad',
  support_ops: 'Soporte y Operación',
  other: 'Otros Gastos Operativos'
};

// Helper: limpiar teléfono y abrir WhatsApp Web / Móvil
export function buildWhatsAppUrl(phone?: string, message: string = ''): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith('3')) {
    digits = `57${digits}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getPlanPrice(planId: PlanId, cadence: PlatformBillingCadence = 'monthly'): number {
  const plans = getLocalPlans();
  const plan = plans.find((p) => p.planId === planId) || DEFAULT_PLANS.find((p) => p.planId === planId);
  if (!plan) return 0;
  return cadence === 'yearly' ? plan.priceYearly : plan.priceMonthly;
}

export function getPlanDisplayName(planId: PlanId): string {
  const plans = getLocalPlans();
  const plan = plans.find((p) => p.planId === planId) || DEFAULT_PLANS.find((p) => p.planId === planId);
  return plan?.name || planId;
}

function readCache<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

// -------------------------------------------------------------------
// 1. VENTAS DE PLATAFORMA (nova_platform_sales)
// -------------------------------------------------------------------

export async function fetchPlatformSales(): Promise<NovaPlatformSale[]> {
  try {
    const snap = await getDocs(query(collection(db, 'nova_platform_sales'), orderBy('createdAt', 'desc')));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as NovaPlatformSale[];
    writeCache(LOCAL_SALES_KEY, list);
    return list;
  } catch (e) {
    console.warn('Firestore fetchPlatformSales fallback:', e);
    return readCache<NovaPlatformSale[]>(LOCAL_SALES_KEY, []);
  }
}

export interface CreatePlatformSaleInput {
  companyId: string;
  companyName: string;
  companyEmail?: string;
  companyTaxId?: string;
  planId: PlanId;
  amountCOP: number;
  discountCOP?: number;
  billingCadence: PlatformBillingCadence;
  saleType: PlatformSaleType;
  salesChannel: PlatformSalesChannel;
  paymentMethod?: PlatformPaymentMethod;
  promoCodeApplied?: string;
  notes?: string;
  activateSubscription?: boolean;
  recordPaymentImmediately?: boolean;
  generateInvoice?: boolean;
  gatewayTransactionId?: string;
  actorEmail?: string;
}

export async function createPlatformSale(input: CreatePlatformSaleInput): Promise<NovaPlatformSale> {
  const now = new Date().toISOString();
  const id = `nsale_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const actor = input.actorEmail || 'SuperAdmin';
  const planName = getPlanDisplayName(input.planId);

  let createdInvoice: NovaPlatformInvoice | null = null;
  let createdPayment: NovaPlatformPayment | null = null;

  // 1. Opcional: generar factura / cuenta de cobro
  if (input.generateInvoice) {
    createdInvoice = await createPlatformInvoice({
      companyId: input.companyId,
      legalNameCustomer: input.companyName,
      taxIdCustomer: input.companyTaxId || '',
      emailCustomer: input.companyEmail || '',
      planId: input.planId,
      billingCadence: input.billingCadence,
      concept: `${SALE_TYPE_LABELS[input.saleType]} · ${planName} (${input.billingCadence === 'yearly' ? 'Anual' : 'Mensual'})`,
      subtotalCOP: input.amountCOP,
      taxRatePercent: 0,
      status: input.recordPaymentImmediately ? 'paid' : 'pending',
      paymentMethod: input.paymentMethod,
      notes: input.notes,
      actorEmail: actor
    });
  }

  // 2. Opcional: registrar pago recibido
  if (input.recordPaymentImmediately) {
    createdPayment = await createPlatformPayment({
      companyId: input.companyId,
      companyName: input.companyName,
      companyEmail: input.companyEmail,
      planId: input.planId,
      saleId: id,
      invoiceId: createdInvoice?.id,
      invoiceNumber: createdInvoice?.invoiceNumber,
      amountPaidCOP: input.amountCOP,
      gatewayTransactionId: input.gatewayTransactionId,
      paymentMethod: input.paymentMethod || 'bancolombia',
      paymentStatus: 'approved',
      notes: input.notes || `Pago por ${SALE_TYPE_LABELS[input.saleType]} - ${planName}`,
      activateCompanyPlan: false, // se activa abajo en el paso 3 para evitar doble llamada
      actorEmail: actor
    });
  }

  // 3. Opcional: activar o renovar la empresa y suscripción
  if (input.activateSubscription) {
    const durationDays = input.billingCadence === 'yearly' ? 365 : 30;
    const periodEnd = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
    await updateCompanyStatusAndPlan(input.companyId, 'active', input.planId, actor);
    try {
      await setDoc(
        doc(db, 'companies', input.companyId),
        {
          status: 'active',
          planId: input.planId,
          trialEndsAt: periodEnd,
          updatedAt: now
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'subscriptions', `sub_${input.companyId}`),
        {
          id: `sub_${input.companyId}`,
          companyId: input.companyId,
          planId: input.planId,
          status: 'active',
          billingInterval: input.billingCadence,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          provider: input.paymentMethod === 'wompi_card' ? 'wompi' : 'manual',
          updatedAt: now
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Firestore subscription activation warning:', e);
    }
  }

  const sale: NovaPlatformSale = {
    id,
    companyId: input.companyId,
    companyName: input.companyName,
    companyEmail: input.companyEmail || '',
    planId: input.planId,
    planName,
    amountCOP: Number(input.amountCOP) || 0,
    discountCOP: Number(input.discountCOP) || 0,
    billingCadence: input.billingCadence,
    saleType: input.saleType,
    salesChannel: input.salesChannel,
    paymentMethod: input.paymentMethod,
    promoCodeApplied: input.promoCodeApplied?.trim() || '',
    notes: input.notes?.trim() || '',
    invoiceId: createdInvoice?.id,
    paymentId: createdPayment?.id,
    createdBy: actor,
    createdAt: now
  };

  const cached = readCache<NovaPlatformSale[]>(LOCAL_SALES_KEY, []);
  writeCache(LOCAL_SALES_KEY, [sale, ...cached]);

  try {
    await setDoc(doc(db, 'nova_platform_sales', id), sale);
    await logAuditEvent({
      companyId: input.companyId,
      companyName: input.companyName,
      actorUid: 'superadmin',
      actorEmail: actor,
      action: 'VENTA_LICENCIA_NOVA',
      resource: `Venta ${id}`,
      details: `${SALE_TYPE_LABELS[input.saleType]} · ${planName} · $${sale.amountCOP.toLocaleString('es-CO')} COP`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore createPlatformSale deferred:', e);
  }

  return sale;
}

export async function deletePlatformSale(id: string): Promise<void> {
  const cached = readCache<NovaPlatformSale[]>(LOCAL_SALES_KEY, []);
  writeCache(LOCAL_SALES_KEY, cached.filter((s) => s.id !== id));
  try {
    await deleteDoc(doc(db, 'nova_platform_sales', id));
  } catch (e) {
    console.warn('Firestore deletePlatformSale deferred:', e);
  }
}

// -------------------------------------------------------------------
// 2. PAGOS RECIBIDOS (nova_platform_payments)
// -------------------------------------------------------------------

export async function fetchPlatformPayments(): Promise<NovaPlatformPayment[]> {
  try {
    const snap = await getDocs(query(collection(db, 'nova_platform_payments'), orderBy('receivedAt', 'desc')));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as NovaPlatformPayment[];
    writeCache(LOCAL_PAYMENTS_KEY, list);
    return list;
  } catch (e) {
    console.warn('Firestore fetchPlatformPayments fallback:', e);
    return readCache<NovaPlatformPayment[]>(LOCAL_PAYMENTS_KEY, []);
  }
}

export interface CreatePlatformPaymentInput {
  companyId: string;
  companyName: string;
  companyEmail?: string;
  planId?: PlanId;
  saleId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  amountPaidCOP: number;
  gatewayTransactionId?: string;
  paymentMethod: PlatformPaymentMethod;
  paymentStatus: PlatformPaymentStatus;
  receivedAt?: string;
  notes?: string;
  activateCompanyPlan?: boolean;
  billingCadence?: PlatformBillingCadence;
  actorEmail?: string;
}

export async function createPlatformPayment(input: CreatePlatformPaymentInput): Promise<NovaPlatformPayment> {
  const now = new Date().toISOString();
  const id = `npay_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const actor = input.actorEmail || 'SuperAdmin';

  const payment: NovaPlatformPayment = {
    id,
    companyId: input.companyId,
    companyName: input.companyName,
    companyEmail: input.companyEmail || '',
    planId: input.planId,
    subscriptionId: `sub_${input.companyId}`,
    saleId: input.saleId,
    invoiceId: input.invoiceId,
    invoiceNumber: input.invoiceNumber,
    amountPaidCOP: Number(input.amountPaidCOP) || 0,
    gatewayTransactionId: input.gatewayTransactionId?.trim() || `REF-${Date.now().toString().slice(-6)}`,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    notes: input.notes?.trim() || '',
    receivedAt: input.receivedAt || now,
    createdBy: actor,
    createdAt: now
  };

  const cached = readCache<NovaPlatformPayment[]>(LOCAL_PAYMENTS_KEY, []);
  writeCache(LOCAL_PAYMENTS_KEY, [payment, ...cached]);

  try {
    await setDoc(doc(db, 'nova_platform_payments', id), payment);

    // Si hay factura asociada y el pago fue aprobado, marcar factura como pagada
    if (input.invoiceId && input.paymentStatus === 'approved') {
      await updatePlatformInvoiceStatus(input.invoiceId, 'paid', input.paymentMethod);
    }

    // Si se solicitó activar el plan al recibir pago aprobado
    if (input.activateCompanyPlan && input.paymentStatus === 'approved') {
      const days = input.billingCadence === 'yearly' ? 365 : 30;
      const periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      await updateCompanyStatusAndPlan(input.companyId, 'active', input.planId, actor);
      await setDoc(
        doc(db, 'companies', input.companyId),
        {
          status: 'active',
          ...(input.planId ? { planId: input.planId } : {}),
          trialEndsAt: periodEnd,
          updatedAt: now
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'subscriptions', `sub_${input.companyId}`),
        {
          id: `sub_${input.companyId}`,
          companyId: input.companyId,
          ...(input.planId ? { planId: input.planId } : {}),
          status: 'active',
          billingInterval: input.billingCadence || 'monthly',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          updatedAt: now
        },
        { merge: true }
      );
    }

    await logAuditEvent({
      companyId: input.companyId,
      companyName: input.companyName,
      actorUid: 'superadmin',
      actorEmail: actor,
      action: 'PAGO_PLATAFORMA_REGISTRADO',
      resource: `Pago ${id}`,
      details: `$${payment.amountPaidCOP.toLocaleString('es-CO')} COP vía ${PAYMENT_METHOD_LABELS[payment.paymentMethod]} (${payment.paymentStatus})`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore createPlatformPayment deferred:', e);
  }

  return payment;
}

export async function updatePlatformPaymentStatus(
  paymentId: string,
  newStatus: PlatformPaymentStatus,
  actorEmail: string = 'SuperAdmin'
): Promise<void> {
  const cached = readCache<NovaPlatformPayment[]>(LOCAL_PAYMENTS_KEY, []);
  const target = cached.find((p) => p.id === paymentId);
  const updated = cached.map((p) => (p.id === paymentId ? { ...p, paymentStatus: newStatus } : p));
  writeCache(LOCAL_PAYMENTS_KEY, updated);

  try {
    await updateDoc(doc(db, 'nova_platform_payments', paymentId), { paymentStatus: newStatus });
    if (newStatus === 'approved' && target?.invoiceId) {
      await updatePlatformInvoiceStatus(target.invoiceId, 'paid', target.paymentMethod);
    }
    if (newStatus === 'approved' && target?.companyId) {
      await updateCompanyStatusAndPlan(target.companyId, 'active', target.planId, actorEmail);
    }
  } catch (e) {
    console.warn('Firestore updatePlatformPaymentStatus deferred:', e);
  }
}

export async function deletePlatformPayment(id: string): Promise<void> {
  const cached = readCache<NovaPlatformPayment[]>(LOCAL_PAYMENTS_KEY, []);
  writeCache(LOCAL_PAYMENTS_KEY, cached.filter((p) => p.id !== id));
  try {
    await deleteDoc(doc(db, 'nova_platform_payments', id));
  } catch (e) {
    console.warn('Firestore deletePlatformPayment deferred:', e);
  }
}

// -------------------------------------------------------------------
// 3. FACTURACIÓN DE LICENCIAS (nova_platform_invoices)
// -------------------------------------------------------------------

export async function fetchPlatformInvoices(): Promise<NovaPlatformInvoice[]> {
  try {
    const snap = await getDocs(query(collection(db, 'nova_platform_invoices'), orderBy('createdAt', 'desc')));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as NovaPlatformInvoice[];
    writeCache(LOCAL_INVOICES_KEY, list);
    return list;
  } catch (e) {
    console.warn('Firestore fetchPlatformInvoices fallback:', e);
    return readCache<NovaPlatformInvoice[]>(LOCAL_INVOICES_KEY, []);
  }
}

export interface CreatePlatformInvoiceInput {
  companyId: string;
  legalNameCustomer: string;
  taxIdCustomer?: string;
  emailCustomer?: string;
  planId: PlanId;
  billingCadence: PlatformBillingCadence;
  concept: string;
  subtotalCOP: number;
  taxRatePercent?: number;
  status?: PlatformInvoiceStatus;
  issuedAt?: string;
  dueDate?: string;
  paymentMethod?: PlatformPaymentMethod;
  notes?: string;
  actorEmail?: string;
}

export async function createPlatformInvoice(input: CreatePlatformInvoiceInput): Promise<NovaPlatformInvoice> {
  const now = new Date().toISOString();
  const id = `ninv_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const year = new Date().getFullYear();
  const seq = Math.floor(1000 + Math.random() * 9000);
  const invoiceNumber = `NOVA-${year}-${seq}`;
  const actor = input.actorEmail || 'SuperAdmin';

  const subtotal = Math.max(0, Number(input.subtotalCOP) || 0);
  const taxRate = Number(input.taxRatePercent) || 0;
  const taxIVA = Math.round((subtotal * taxRate) / 100);
  const total = subtotal + taxIVA;

  const issuedAt = input.issuedAt || now.split('T')[0];
  const dueDate =
    input.dueDate ||
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const status: PlatformInvoiceStatus = input.status || 'pending';

  const invoice: NovaPlatformInvoice = {
    id,
    invoiceNumber,
    companyId: input.companyId,
    legalNameCustomer: input.legalNameCustomer,
    taxIdCustomer: input.taxIdCustomer || '',
    emailCustomer: input.emailCustomer || '',
    planId: input.planId,
    planName: getPlanDisplayName(input.planId),
    billingCadence: input.billingCadence,
    concept: input.concept.trim(),
    subtotalCOP: subtotal,
    taxRatePercent: taxRate,
    taxIVACOP: taxIVA,
    totalCOP: total,
    status,
    issuedAt,
    dueDate,
    paidAt: status === 'paid' ? now : undefined,
    paymentMethod: input.paymentMethod,
    notes: input.notes?.trim() || '',
    createdBy: actor,
    createdAt: now
  };

  const cached = readCache<NovaPlatformInvoice[]>(LOCAL_INVOICES_KEY, []);
  writeCache(LOCAL_INVOICES_KEY, [invoice, ...cached]);

  try {
    const cleanInvoice = Object.fromEntries(
      Object.entries(invoice).filter(([, v]) => v !== undefined)
    );
    await setDoc(doc(db, 'nova_platform_invoices', id), cleanInvoice);
    await logAuditEvent({
      companyId: input.companyId,
      companyName: input.legalNameCustomer,
      actorUid: 'superadmin',
      actorEmail: actor,
      action: 'FACTURA_NOVA_EMITIDA',
      resource: invoiceNumber,
      details: `Factura ${invoiceNumber} por $${total.toLocaleString('es-CO')} COP (${status})`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore createPlatformInvoice deferred:', e);
  }

  return invoice;
}

export async function updatePlatformInvoiceStatus(
  invoiceId: string,
  status: PlatformInvoiceStatus,
  paymentMethod?: PlatformPaymentMethod
): Promise<void> {
  const now = new Date().toISOString();
  const cached = readCache<NovaPlatformInvoice[]>(LOCAL_INVOICES_KEY, []);
  const updated = cached.map((inv) =>
    inv.id === invoiceId
      ? {
          ...inv,
          status,
          paidAt: status === 'paid' ? now : inv.paidAt,
          ...(paymentMethod ? { paymentMethod } : {})
        }
      : inv
  );
  writeCache(LOCAL_INVOICES_KEY, updated);

  try {
    const patch: Record<string, any> = { status };
    if (status === 'paid') patch.paidAt = now;
    if (paymentMethod) patch.paymentMethod = paymentMethod;
    await updateDoc(doc(db, 'nova_platform_invoices', invoiceId), patch);
  } catch (e) {
    console.warn('Firestore updatePlatformInvoiceStatus deferred:', e);
  }
}

export async function deletePlatformInvoice(id: string): Promise<void> {
  const cached = readCache<NovaPlatformInvoice[]>(LOCAL_INVOICES_KEY, []);
  writeCache(LOCAL_INVOICES_KEY, cached.filter((i) => i.id !== id));
  try {
    await deleteDoc(doc(db, 'nova_platform_invoices', id));
  } catch (e) {
    console.warn('Firestore deletePlatformInvoice deferred:', e);
  }
}

// -------------------------------------------------------------------
// 4. GASTOS PROPIOS DE PLATAFORMA NOVA (nova_platform_expenses)
// -------------------------------------------------------------------

export async function fetchPlatformExpenses(): Promise<NovaPlatformExpense[]> {
  try {
    const snap = await getDocs(query(collection(db, 'nova_platform_expenses'), orderBy('paidAt', 'desc')));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as NovaPlatformExpense[];
    writeCache(LOCAL_EXPENSES_KEY, list);
    return list;
  } catch (e) {
    console.warn('Firestore fetchPlatformExpenses fallback:', e);
    return readCache<NovaPlatformExpense[]>(LOCAL_EXPENSES_KEY, []);
  }
}

export async function createPlatformExpense(
  input: Omit<NovaPlatformExpense, 'id' | 'createdAt'>
): Promise<NovaPlatformExpense> {
  const now = new Date().toISOString();
  const id = `nexp_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const expense: NovaPlatformExpense = {
    ...input,
    id,
    amountCOP: Number(input.amountCOP) || 0,
    createdAt: now
  };

  const cached = readCache<NovaPlatformExpense[]>(LOCAL_EXPENSES_KEY, []);
  writeCache(LOCAL_EXPENSES_KEY, [expense, ...cached]);

  try {
    const clean = Object.fromEntries(Object.entries(expense).filter(([, v]) => v !== undefined));
    await setDoc(doc(db, 'nova_platform_expenses', id), clean);
  } catch (e) {
    console.warn('Firestore createPlatformExpense deferred:', e);
  }

  return expense;
}

export async function deletePlatformExpense(id: string): Promise<void> {
  const cached = readCache<NovaPlatformExpense[]>(LOCAL_EXPENSES_KEY, []);
  writeCache(LOCAL_EXPENSES_KEY, cached.filter((e) => e.id !== id));
  try {
    await deleteDoc(doc(db, 'nova_platform_expenses', id));
  } catch (e) {
    console.warn('Firestore deletePlatformExpense deferred:', e);
  }
}

// -------------------------------------------------------------------
// 5. CONFIGURACIÓN GLOBAL DE PLATAFORMA (nova_platform_settings)
// -------------------------------------------------------------------

export async function fetchPlatformSettings(): Promise<NovaPlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'nova_platform_settings', 'global_config'));
    if (snap.exists()) {
      const merged = { ...DEFAULT_PLATFORM_SETTINGS, ...snap.data(), id: snap.id } as NovaPlatformSettings;
      writeCache(LOCAL_SETTINGS_KEY, merged);
      return merged;
    }
  } catch (e) {
    console.warn('Firestore fetchPlatformSettings fallback:', e);
  }
  return readCache<NovaPlatformSettings>(LOCAL_SETTINGS_KEY, DEFAULT_PLATFORM_SETTINGS);
}

export async function savePlatformSettings(
  updates: Partial<NovaPlatformSettings>,
  actorEmail: string = 'SuperAdmin'
): Promise<NovaPlatformSettings> {
  const current = readCache<NovaPlatformSettings>(LOCAL_SETTINGS_KEY, DEFAULT_PLATFORM_SETTINGS);
  const next: NovaPlatformSettings = {
    ...current,
    ...updates,
    id: 'global_config',
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail
  };
  writeCache(LOCAL_SETTINGS_KEY, next);

  try {
    await setDoc(doc(db, 'nova_platform_settings', 'global_config'), next, { merge: true });
    await logAuditEvent({
      actorUid: 'superadmin',
      actorEmail,
      action: 'CONFIG_GLOBAL_NOVA_ACTUALIZADA',
      resource: 'nova_platform_settings/global_config',
      details: `Días de prueba: ${next.defaultTrialDays} · Moneda: ${next.currencyPrimary}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore savePlatformSettings deferred:', e);
  }

  return next;
}

// Re-export helper para prórrogas desde Cartera / Solicitudes
export { extendCompanyTrial };
