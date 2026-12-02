import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot 
} from 'firebase/firestore';
import { db, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { 
  Company, 
  Membership, 
  Plan, 
  PlanId, 
  Subscription, 
  SubscriptionStatus, 
  CompanyStatus, 
  CompanyRole, 
  Invitation, 
  AuditLog, 
  AppModuleId,
  CompanyRoleConfig,
  RolePermissions,
  RoleActionPermissions,
  RoleModulePermissions
} from '@/src/types';

// -------------------------------------------------------------------
// DEFAULT COMMERCIAL PLANS CONFIGURATION
// -------------------------------------------------------------------

export const APP_MODULE_LABELS_ES: Record<string, string> = {
  dashboard: 'Panel Principal',
  projects: 'Proyectos',
  sales: 'Ventas',
  clients: 'Clientes',
  invoices: 'Facturación',
  payments: 'Pagos y Abonos',
  expenses: 'Costos de Proyectos',
  'monthly-expenses': 'Gastos Mensuales',
  monthlyExpenses: 'Gastos Mensuales',
  balance: 'Balance',
  reports: 'Reportes',
  inventory: 'Inventario',
  settings: 'Configuración',
  'settings-advanced': 'Configuración Avanzada',
  settingsAdvanced: 'Configuración Avanzada'
};

export function getModuleLabelEs(moduleId: string): string {
  return APP_MODULE_LABELS_ES[moduleId] || moduleId;
}

export const DEFAULT_PLANS: Plan[] = [
  {
    planId: 'plan-essential',
    name: 'NOVA Essential',
    description: 'Gestión comercial y operativa esencial para pequeñas empresas y profesionales independientes.',
    priceMonthly: 49900,
    priceYearly: 499000,
    currency: 'COP',
    billingInterval: 'monthly',
    enabledModules: ['dashboard', 'projects', 'clients', 'invoices', 'payments', 'settings'],
    maxUsers: 2,
    maxCompanies: 1,
    features: [
      'Hasta 2 usuarios incluidos',
      'Panel Principal de control operativo',
      'Gestión de Proyectos & Tablero Kanban',
      'Directorio de Clientes y Contactos',
      'Facturación y Cuentas por Cobrar',
      'Registro de Pagos y Abonos',
      'Configuración e Identidad Visual',
      'Soporte estándar'
    ],
    isActive: true,
    displayOrder: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    planId: 'plan-business',
    name: 'NOVA Business',
    description: 'Control comercial, inventario completo y gastos fijos para empresas en crecimiento.',
    priceMonthly: 99900,
    priceYearly: 999000,
    currency: 'COP',
    billingInterval: 'monthly',
    enabledModules: [
      'dashboard', 
      'projects', 
      'sales',
      'clients', 
      'inventory',
      'invoices', 
      'payments', 
      'monthly-expenses', 
      'settings'
    ],
    maxUsers: 5,
    maxCompanies: 1,
    features: [
      'Hasta 5 usuarios incluidos',
      'Todo lo incluido en Essential',
      'Módulo de Ventas y Cotizaciones comerciales',
      'Inventario Completo: compras, proveedores, stock y kardex',
      'Gastos Mensuales Operativos Fijos y plantillas',
      'Alertas automáticas de facturas y gastos por vencer',
      'Soporte prioritario por WhatsApp'
    ],
    isActive: true,
    displayOrder: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    planId: 'plan-enterprise',
    name: 'NOVA Enterprise',
    description: 'Potencia administrativa superior, costeo de proyectos, balances financieros y reportes avanzados.',
    priceMonthly: 249900,
    priceYearly: 2499000,
    currency: 'COP',
    billingInterval: 'monthly',
    enabledModules: [
      'dashboard', 
      'projects', 
      'sales', 
      'clients', 
      'inventory', 
      'invoices', 
      'payments', 
      'monthly-expenses', 
      'expenses', 
      'balance', 
      'reports', 
      'settings', 
      'settings-advanced'
    ],
    maxUsers: 10,
    maxCompanies: 1,
    features: [
      'Hasta 10 usuarios incluidos',
      'Todo lo incluido en Business',
      'Costos Directos por Proyecto y margen de utilidad real',
      'Balance General Mensual y Estado de Resultados consolidado',
      'Centro de Reportes Ejecutivos y exportación PDF/Excel',
      'Inventario multi-bodega y transferencias entre ubicaciones',
      'Gestión avanzada de Roles y Permisos RBAC',
      'Historial completo de auditoría y trazabilidad',
      'Soporte VIP preferencial con asesor dedicado'
    ],
    isActive: true,
    displayOrder: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export function getInventoryPlanPermissions(planId?: PlanId): import('@/src/types').InventoryPlanPermissions {
  const p = planId || 'plan-business';
  if (p === 'plan-enterprise') {
    return {
      allowPurchases: true,
      allowSuppliers: true,
      allowProjectConsumption: true,
      allowValuationReports: true,
      allowMultiWarehouse: true,
      allowWarehouseTransfers: true,
      allowAdvancedAudit: true,
      maxWarehouses: 999
    };
  }
  if (p === 'plan-business') {
    return {
      allowPurchases: true,
      allowSuppliers: true,
      allowProjectConsumption: true,
      allowValuationReports: true,
      allowMultiWarehouse: false,
      allowWarehouseTransfers: false,
      allowAdvancedAudit: false,
      maxWarehouses: 2
    };
  }
  // Essential
  return {
    allowPurchases: false,
    allowSuppliers: false,
    allowProjectConsumption: false,
    allowValuationReports: false,
    allowMultiWarehouse: false,
    allowWarehouseTransfers: false,
    allowAdvancedAudit: false,
    maxWarehouses: 1
  };
}

const LOCAL_PLANS_KEY = 'nova_saas_plans';
const LOCAL_COMPANIES_KEY = 'nova_saas_companies';
const LOCAL_MEMBERSHIPS_KEY = 'nova_saas_memberships';
const LOCAL_SUBSCRIPTIONS_KEY = 'nova_saas_subscriptions';
const LOCAL_INVITATIONS_KEY = 'nova_saas_invitations';
const LOCAL_AUDIT_KEY = 'nova_saas_audit_logs';

// Official Corporate Company ID exclusively owned by the SuperAdmin (100% isolated from client tenants)
export const SUPERADMIN_OFFICIAL_COMPANY_ID = 'comp-nova-suite-official';

// Default initial company for bootstrap & migration
export const DEFAULT_INITIAL_COMPANY: Company = {
  id: 'comp-dh-publicidad',
  name: 'NOVA BUSINESS SUITE',
  taxId: '901.458.789-2',
  country: 'Colombia',
  phone: '+57 310 456 7890',
  email: 'dhpublicidadgrafica@gmail.com',
  ownerUid: 'admin-primary-user',
  planId: 'plan-business',
  status: 'active',
  logoUrl: '/logo.png',
  city: 'Bogotá D.C.',
  address: 'Calle 100 # 19-61, Oficina 502',
  website: 'https://novabusiness.co',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: new Date().toISOString()
};

// -------------------------------------------------------------------
// PLANS OPERATIONS
// -------------------------------------------------------------------

function normalizeLegacyEnterprisePlan(plans: Plan[]): { plans: Plan[]; migratedPlan: Plan | null } {
  let migratedPlan: Plan | null = null;
  const normalized = plans.map((p) => {
    const hasLegacy50Feature = Array.isArray(p.features) && p.features.some((f) => f.includes('50 usuarios'));
    if (p.planId === 'plan-enterprise' && p.maxUsers === 50 && hasLegacy50Feature) {
      migratedPlan = {
        ...p,
        maxUsers: 10,
        features: p.features.map((f) => f.replace(/50 usuarios/g, '10 usuarios')),
        updatedAt: new Date().toISOString()
      };
      return migratedPlan;
    }
    return p;
  });
  return { plans: normalized, migratedPlan };
}

export function needsPlanSpecificationUpgrade(plans: Plan[]): boolean {
  const essential = plans.find(p => p.planId === 'plan-essential');
  const business = plans.find(p => p.planId === 'plan-business');
  // Si Essential incluye inventory o Business incluye expenses, están desactualizados
  if (essential && Array.isArray(essential.enabledModules) && essential.enabledModules.includes('inventory')) return true;
  if (business && Array.isArray(business.enabledModules) && business.enabledModules.includes('expenses')) return true;
  if (business && Array.isArray(business.enabledModules) && !business.enabledModules.includes('sales')) return true;
  return false;
}

export function getLocalPlans(): Plan[] {
  try {
    const raw = localStorage.getItem(LOCAL_PLANS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Plan[];
      if (needsPlanSpecificationUpgrade(parsed)) {
        saveLocalPlans(DEFAULT_PLANS);
        return DEFAULT_PLANS;
      }
      const { plans, migratedPlan } = normalizeLegacyEnterprisePlan(parsed);
      if (migratedPlan) {
        saveLocalPlans(plans);
      }
      return plans;
    }
  } catch {}
  return DEFAULT_PLANS;
}

export function saveLocalPlans(plans: Plan[]) {
  try {
    localStorage.setItem(LOCAL_PLANS_KEY, JSON.stringify(plans));
  } catch {}
}

export async function syncOfficialPlansToFirestore(actorEmail: string = 'SuperAdmin'): Promise<Plan[]> {
  const updatedPlans: Plan[] = [];
  for (const defaultPlan of DEFAULT_PLANS) {
    const planToSave: Plan = {
      ...defaultPlan,
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, 'plans', defaultPlan.planId), planToSave);
    } catch (e) {
      console.warn('Could not sync plan to Firestore:', defaultPlan.planId, e);
    }
    updatedPlans.push(planToSave);
  }
  saveLocalPlans(updatedPlans);
  try {
    await logAuditEvent({
      actorUid: 'superadmin',
      actorEmail,
      action: 'PLAN_SINCRONIZADO',
      resource: 'Catálogo de Planes Oficiales',
      details: 'Se sincronizó la especificación oficial de módulos y límites para Essential, Business y Enterprise.',
      result: 'success'
    });
  } catch {}
  return updatedPlans;
}

export async function fetchPlans(): Promise<Plan[]> {
  try {
    const snap = await getDocs(query(collection(db, 'plans'), orderBy('displayOrder', 'asc')));
    if (!snap.empty) {
      const rawPlans = snap.docs.map(d => ({ planId: d.id, ...d.data() })) as Plan[];
      
      // Si los planes en Firestore tienen módulos de la especificación antigua, actualizarlos de inmediato
      if (needsPlanSpecificationUpgrade(rawPlans)) {
        console.log('[SAAS] Actualizando catálogo de planes en Firestore con las especificaciones oficiales...');
        const updated = await syncOfficialPlansToFirestore();
        return updated;
      }

      const { plans, migratedPlan } = normalizeLegacyEnterprisePlan(rawPlans);
      saveLocalPlans(plans);
      if (migratedPlan) {
        try {
          await setDoc(doc(db, 'plans', migratedPlan.planId), migratedPlan, { merge: true });
        } catch {
          // Non-SuperAdmin sessions cannot write /plans
        }
      }
      return plans;
    } else {
      // Si la colección está vacía en Firestore, inicializarla con los planes oficiales
      return await syncOfficialPlansToFirestore();
    }
  } catch (e) {
    console.warn('Could not fetch plans from Firestore, using local defaults:', e);
  }
  return getLocalPlans();
}

export async function savePlan(plan: Plan, actorEmail: string = 'SuperAdmin'): Promise<void> {
  const plans = getLocalPlans();
  const idx = plans.findIndex(p => p.planId === plan.planId);
  const syncedFeatures = Array.isArray(plan.features)
    ? plan.features.map((f) => f.replace(/Hasta \d+ usuarios/g, `Hasta ${plan.maxUsers} usuarios`))
    : plan.features;
  const updatedPlan = { ...plan, features: syncedFeatures, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    plans[idx] = updatedPlan;
  } else {
    plans.push(updatedPlan);
  }
  saveLocalPlans(plans);

  try {
    await setDoc(doc(db, 'plans', plan.planId), updatedPlan);
    await logAuditEvent({
      actorUid: 'superadmin',
      actorEmail,
      action: 'PLAN_MODIFICADO',
      resource: `Plan: ${plan.name}`,
      details: `Precio: $${plan.priceMonthly.toLocaleString('es-CO')} COP / Límite: ${plan.maxUsers} usuarios`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore plan sync deferred:', e);
  }
}

// -------------------------------------------------------------------
// COMPANY & MEMBERSHIP CREATION / RESOLUTION
// -------------------------------------------------------------------

export async function getCompanyById(companyId: string): Promise<Company | null> {
  try {
    const snap = await getDoc(doc(db, 'companies', companyId));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Company;
    }
  } catch (e) {
    console.warn('Firestore getCompanyById fallback:', e);
  }
  // Check local fallback
  const localCompanies: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  const found = localCompanies.find(c => c.id === companyId);
  if (found) return found;
  if (companyId === DEFAULT_INITIAL_COMPANY.id) return DEFAULT_INITIAL_COMPANY;
  return null;
}

export async function getUserMemberships(uid: string, userEmail?: string): Promise<Membership[]> {
  const cleanEmail = userEmail?.trim().toLowerCase();
  const results: Membership[] = [];

  // 1. Try Firestore
  try {
    const q1 = query(collection(db, 'memberships'), where('uid', '==', uid));
    const snap1 = await getDocs(q1);
    if (!snap1.empty) {
      for (const d of snap1.docs) {
        results.push({ id: d.id, ...d.data() } as Membership);
      }
    }

    if (cleanEmail) {
      const q2 = query(collection(db, 'memberships'), where('email', '==', cleanEmail));
      const snap2 = await getDocs(q2);
      if (!snap2.empty) {
        for (const d of snap2.docs) {
          if (!results.some(r => r.id === d.id || r.companyId === d.data().companyId)) {
            results.push({ id: d.id, ...d.data() } as Membership);
          }
        }
      }
    }
  } catch (e) {
    console.warn('Firestore getUserMemberships fallback:', e);
  }

  // 2. Local memberships fallback
  const localMemberships: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
  const matchedLocal = localMemberships.filter(m => 
    m.uid === uid || (cleanEmail && m.email && m.email.toLowerCase() === cleanEmail)
  );
  for (const m of matchedLocal) {
    if (!results.some(r => r.companyId === m.companyId)) {
      results.push(m);
    }
  }

  // 3. Registered accounts fallback (nova_registered_accounts)
  const registeredAccounts: any[] = JSON.parse(localStorage.getItem('nova_registered_accounts') || '[]');
  const matchedAccount = registeredAccounts.find(a => 
    (cleanEmail && a.email && a.email.toLowerCase() === cleanEmail) || a.uid === uid
  );
  if (matchedAccount && matchedAccount.companyId) {
    if (!results.some(r => r.companyId === matchedAccount.companyId)) {
      results.push({
        id: `mem_${uid}_${matchedAccount.companyId}`,
        companyId: matchedAccount.companyId,
        companyName: matchedAccount.companyName || 'Mi Empresa',
        uid,
        email: matchedAccount.email,
        displayName: matchedAccount.name || 'Administrador',
        role: 'ADMINISTRADOR',
        status: 'active',
        joinedAt: matchedAccount.createdAt || new Date().toISOString()
      });
    }
  }

  // 4. Local companies fallback by ownerUid or email
  const localCompanies: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  const ownedCompanies = localCompanies.filter(c => 
    c.ownerUid === uid || (cleanEmail && c.email && c.email.toLowerCase() === cleanEmail)
  );
  for (const c of ownedCompanies) {
    if (!results.some(r => r.companyId === c.id)) {
      results.push({
        id: `mem_${uid}_${c.id}`,
        companyId: c.id,
        companyName: c.name,
        uid,
        email: c.email,
        displayName: 'Administrador',
        role: 'ADMINISTRADOR',
        status: 'active',
        joinedAt: c.createdAt
      });
    }
  }

  return results;
}

export interface RegisterCompanyInput {
  adminName: string;
  adminEmail: string;
  adminUid: string;
  companyName: string;
  taxId?: string;
  phone?: string;
  country: string;
  initialPlanId?: PlanId;
}

export async function ensureSuperAdminOfficialCompany(
  adminUid: string,
  adminEmail: string,
  adminName: string = 'SuperAdmin Nova'
): Promise<Company> {
  const companyId = SUPERADMIN_OFFICIAL_COMPANY_ID;
  const now = new Date().toISOString();
  const cleanEmail = (adminEmail || 'novasuperadmin1@gmail.com').trim().toLowerCase();

  try {
    const existingSnap = await getDoc(doc(db, 'companies', companyId));
    if (existingSnap.exists()) {
      const existing = { id: existingSnap.id, ...existingSnap.data() } as Company;
      // Asegurar que la cuenta corporativa del SuperAdmin mantenga siempre Enterprise activo
      if (existing.planId !== 'plan-enterprise' || existing.status !== 'active') {
        const patched: Company = {
          ...existing,
          planId: 'plan-enterprise',
          status: 'active',
          updatedAt: now
        };
        await setDoc(doc(db, 'companies', companyId), { planId: 'plan-enterprise', status: 'active', updatedAt: now }, { merge: true });
        return patched;
      }
      return existing;
    }
  } catch (e) {
    console.warn('Firestore check ensureSuperAdminOfficialCompany warning:', e);
  }

  const tenYearsLater = new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000).toISOString();
  const officialCompany: Company = {
    id: companyId,
    name: 'NOVA SUITE',
    taxId: '',
    country: 'Colombia',
    phone: '',
    email: cleanEmail,
    ownerUid: adminUid,
    planId: 'plan-enterprise',
    status: 'active',
    logoUrl: '/logo.png',
    city: 'Colombia',
    address: '',
    website: 'https://novasuite.com.co',
    createdAt: now,
    updatedAt: now
  };

  const membershipId = `${adminUid}_${companyId}`;
  const officialMembership: Membership = {
    id: membershipId,
    companyId,
    companyName: officialCompany.name,
    uid: adminUid,
    email: cleanEmail,
    displayName: adminName.trim() || 'SuperAdmin Nova',
    role: 'ADMINISTRADOR',
    status: 'active',
    joinedAt: now
  };

  const subscriptionId = `sub_${companyId}`;
  const officialSubscription: Subscription = {
    id: subscriptionId,
    companyId,
    planId: 'plan-enterprise',
    status: 'active',
    billingInterval: 'yearly',
    currentPeriodStart: now,
    currentPeriodEnd: tenYearsLater,
    provider: 'manual',
    createdAt: now,
    updatedAt: now
  };

  try {
    await setDoc(doc(db, 'companies', companyId), officialCompany, { merge: true });
    await setDoc(doc(db, 'memberships', membershipId), officialMembership, { merge: true });
    await setDoc(doc(db, 'subscriptions', subscriptionId), officialSubscription, { merge: true });
    await setDoc(doc(db, 'companies', companyId, 'settings', 'roles'), {
      roles: DEFAULT_COMPANY_ROLES,
      createdAt: now,
      updatedAt: now,
      updatedBy: cleanEmail
    }, { merge: true });
    await setDoc(doc(db, 'settings', `settings_${companyId}`), {
      id: `settings_${companyId}`,
      companyId,
      companyName: 'NOVA SUITE',
      nit: '',
      phone: '',
      whatsapp: '',
      email: cleanEmail,
      address: '',
      city: 'Colombia',
      website: 'https://novasuite.com.co',
      logo: '/logo.png',
      logoType: 'custom',
      primaryColor: '#0284C7',
      secondaryColor: '#06B6D4',
      sidebarColor: '#0B192C',
      tagline: 'Suite de Control Empresarial & Financiero',
      currency: 'COP',
      createdAt: now,
      updatedAt: now
    }, { merge: true });
  } catch (e) {
    console.warn('Firestore creation ensureSuperAdminOfficialCompany deferred:', e);
  }

  return officialCompany;
}

export async function registerNewCompany(input: RegisterCompanyInput): Promise<{ company: Company; membership: Membership; subscription: Subscription }> {
  const companyId = `comp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = new Date().toISOString();
  const planId = input.initialPlanId || 'plan-business';

  const trialDays = 15;
  const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();

  const newCompany: Company = {
    id: companyId,
    name: input.companyName.trim(),
    taxId: input.taxId?.trim() || '',
    country: input.country || 'Colombia',
    phone: input.phone?.trim() || '',
    email: input.adminEmail.trim().toLowerCase(),
    ownerUid: input.adminUid,
    planId,
    status: 'trialing',
    trialDays: 15,
    trialEndsAt,
    createdAt: now,
    updatedAt: now
  };

  const membershipId = `${input.adminUid}_${companyId}`;
  const newMembership: Membership = {
    id: membershipId,
    companyId,
    companyName: newCompany.name,
    uid: input.adminUid,
    email: input.adminEmail.trim().toLowerCase(),
    displayName: input.adminName.trim(),
    role: 'ADMINISTRADOR',
    status: 'active',
    joinedAt: now
  };

  // 15 days free trial for each client
  const subscriptionId = `sub_${companyId}`;
  const newSubscription: Subscription = {
    id: subscriptionId,
    companyId,
    planId,
    status: 'trialing',
    billingInterval: 'monthly',
    currentPeriodStart: now,
    currentPeriodEnd: trialEndsAt,
    provider: 'free_trial',
    createdAt: now,
    updatedAt: now
  };

  // 1. Update local stores immediately
  const localCompanies: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  localCompanies.push(newCompany);
  localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(localCompanies));

  const localMemberships: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
  localMemberships.push(newMembership);
  localStorage.setItem(LOCAL_MEMBERSHIPS_KEY, JSON.stringify(localMemberships));

  const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
  localSubs.push(newSubscription);
  localStorage.setItem(LOCAL_SUBSCRIPTIONS_KEY, JSON.stringify(localSubs));

  localStorage.setItem(`nova_roles_${companyId}`, JSON.stringify(DEFAULT_COMPANY_ROLES));

  // 2. Sync to Firestore
  try {
    await setDoc(doc(db, 'companies', companyId), newCompany);
    await setDoc(doc(db, 'memberships', membershipId), newMembership);
    await setDoc(doc(db, 'subscriptions', subscriptionId), newSubscription);

    // Initialize company roles in primary DB
    await setDoc(doc(db, 'companies', companyId, 'settings', 'roles'), {
      roles: DEFAULT_COMPANY_ROLES,
      createdAt: now,
      updatedAt: now,
      updatedBy: input.adminEmail
    }, { merge: true });

    // Initialize company branding & configuration in primary DB
    await setDoc(doc(db, 'settings', `settings_${companyId}`), {
      id: `settings_${companyId}`,
      companyId,
      companyName: newCompany.name,
      nit: input.taxId?.trim() || '',
      phone: input.phone?.trim() || '',
      whatsapp: input.phone?.trim() || '',
      email: input.adminEmail.trim().toLowerCase(),
      country: input.country || 'Colombia',
      logo: '/logo.png',
      logoType: 'custom',
      primaryColor: '#0284C7',
      secondaryColor: '#06B6D4',
      sidebarColor: '#0B192C',
      tagline: 'Suite de Control Empresarial & Financiero',
      currency: 'COP',
      createdAt: now,
      updatedAt: now
    }, { merge: true });

    await logAuditEvent({
      companyId,
      companyName: newCompany.name,
      actorUid: input.adminUid,
      actorEmail: input.adminEmail,
      action: 'EMPRESA_REGISTRADA',
      resource: `Empresa: ${newCompany.name}`,
      details: `Plan inicial: ${planId}. Administrador: ${input.adminName}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore multi-tenant registration postponed:', e);
  }

  return { company: newCompany, membership: newMembership, subscription: newSubscription };
}

// -------------------------------------------------------------------
// SUBSCRIPTION & ACCESS ENFORCEMENT
// -------------------------------------------------------------------

export async function getCompanySubscription(companyId: string): Promise<Subscription | null> {
  try {
    const snap = await getDoc(doc(db, 'subscriptions', `sub_${companyId}`));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Subscription;
    }
  } catch (e) {
    console.warn('Firestore getCompanySubscription fallback:', e);
  }

  const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
  const found = localSubs.find(s => s.companyId === companyId);
  if (found) return found;

  // Default active subscription for demo/initial company
  return {
    id: `sub_${companyId}`,
    companyId,
    planId: 'plan-business',
    status: 'active',
    billingInterval: 'monthly',
    currentPeriodStart: new Date().toISOString(),
    currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    provider: 'manual',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function hasModuleAccess(planId: PlanId, moduleId: AppModuleId): boolean {
  // 1. Módulos universales incluidos en todos los planes (Essential, Business, Enterprise)
  if (
    moduleId === 'dashboard' || 
    moduleId === 'projects' || 
    moduleId === 'clients' || 
    moduleId === 'invoices' || 
    moduleId === 'payments' || 
    moduleId === 'settings'
  ) {
    return true;
  }

  // 2. Módulos exclusivos del Plan Enterprise (Costos de proyectos, Balances, Reportes y Roles avanzados)
  if (
    moduleId === 'expenses' || 
    moduleId === 'balance' || 
    moduleId === 'reports' || 
    moduleId === 'settings-advanced'
  ) {
    return planId === 'plan-enterprise';
  }

  // 3. Módulos incluidos a partir del Plan Business (Ventas, Inventario Completo y Gastos Mensuales)
  if (
    moduleId === 'sales' || 
    moduleId === 'inventory' || 
    moduleId === 'monthly-expenses'
  ) {
    return planId === 'plan-business' || planId === 'plan-enterprise';
  }

  const plans = getLocalPlans();
  const plan = plans.find(p => p.planId === planId) || DEFAULT_PLANS.find(p => p.planId === planId);
  if (plan && plan.enabledModules) {
    return plan.enabledModules.includes(moduleId);
  }

  return false;
}

export async function canAddUser(companyId: string, planId: PlanId): Promise<{ allowed: boolean; currentCount: number; maxUsers: number }> {
  const plans = getLocalPlans();
  const plan = plans.find(p => p.planId === planId) || DEFAULT_PLANS[1];
  const maxUsers = plan.maxUsers;

  let currentCount = 1;
  try {
    const q = query(
      collection(db, 'memberships'), 
      where('companyId', '==', companyId),
      where('status', '==', 'active')
    );
    const snap = await getDocs(q);
    currentCount = snap.size || 1;
  } catch {
    const localMemberships: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
    currentCount = localMemberships.filter(m => m.companyId === companyId && m.status === 'active').length || 1;
  }

  return {
    allowed: currentCount < maxUsers,
    currentCount,
    maxUsers
  };
}

// -------------------------------------------------------------------
// TEAM & INVITATIONS
// -------------------------------------------------------------------

export async function getCompanyMembers(companyId: string): Promise<Membership[]> {
  try {
    const q = query(collection(db, 'memberships'), where('companyId', '==', companyId));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Membership[];
    }
  } catch (e) {
    console.warn('Firestore getCompanyMembers fallback:', e);
  }

  const local: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
  const list = local.filter(m => m.companyId === companyId);
  if (list.length > 0) return list;

  return [];
}

export async function inviteMember(
  companyId: string, 
  companyName: string, 
  email: string, 
  role: CompanyRole, 
  invitedBy: string,
  invitedByName?: string
): Promise<Invitation> {
  const invId = `inv_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const token = `tok_${Math.random().toString(36).substring(2)}${Date.now().toString(36)}`;
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const invitation: Invitation = {
    id: invId,
    companyId,
    companyName,
    email: email.trim().toLowerCase(),
    role,
    token,
    status: 'pending',
    invitedBy,
    invitedByName: invitedByName || 'Administrador',
    createdAt: now.toISOString(),
    expiresAt: expires
  };

  const local: Invitation[] = JSON.parse(localStorage.getItem(LOCAL_INVITATIONS_KEY) || '[]');
  local.push(invitation);
  localStorage.setItem(LOCAL_INVITATIONS_KEY, JSON.stringify(local));

  try {
    await setDoc(doc(db, 'invitations', invId), invitation);
    await logAuditEvent({
      companyId,
      companyName,
      actorUid: invitedBy,
      actorEmail: invitedByName || invitedBy,
      action: 'INVITACION_ENVIADA',
      resource: `Usuario: ${email}`,
      details: `Rol asignado: ${role}. Token generado con vencimiento a 7 días.`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore inviteMember error:', e);
  }

  return invitation;
}

export async function getCompanyInvitations(companyId: string): Promise<Invitation[]> {
  try {
    const q = query(collection(db, 'invitations'), where('companyId', '==', companyId));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Invitation[];
    }
  } catch (e) {
    console.warn('Firestore getCompanyInvitations fallback:', e);
  }
  const local: Invitation[] = JSON.parse(localStorage.getItem(LOCAL_INVITATIONS_KEY) || '[]');
  return local.filter(i => i.companyId === companyId);
}

export async function updateMemberRole(membershipId: string, newRole: CompanyRole, actorEmail: string): Promise<void> {
  const local: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
  const idx = local.findIndex(m => m.id === membershipId);
  if (idx >= 0) {
    local[idx].role = newRole;
    localStorage.setItem(LOCAL_MEMBERSHIPS_KEY, JSON.stringify(local));
  }

  try {
    await updateDoc(doc(db, 'memberships', membershipId), {
      role: newRole,
      updatedAt: new Date().toISOString()
    });
    await logAuditEvent({
      actorUid: 'current-user',
      actorEmail,
      action: 'ROL_ACTUALIZADO',
      resource: `Membresía: ${membershipId}`,
      details: `Nuevo rol: ${newRole}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore updateMemberRole deferred:', e);
  }
}

export async function removeMember(membershipId: string, actorEmail: string): Promise<void> {
  const local: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
  localStorage.setItem(LOCAL_MEMBERSHIPS_KEY, JSON.stringify(local.filter(m => m.id !== membershipId)));

  try {
    await deleteDoc(doc(db, 'memberships', membershipId));
    await logAuditEvent({
      actorUid: 'current-user',
      actorEmail,
      action: 'INTEGRANTE_ELIMINADO',
      resource: `Membresía: ${membershipId}`,
      details: `Se desactivó el acceso a la empresa.`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore removeMember deferred:', e);
  }
}

// -------------------------------------------------------------------
// SUPERADMIN & AUDIT LOGS
// -------------------------------------------------------------------

export async function logAuditEvent(event: Omit<AuditLog, 'id' | 'createdAt'>): Promise<void> {
  const id = `audit_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const auditItem: AuditLog = {
    ...event,
    id,
    createdAt: new Date().toISOString()
  };

  const local: AuditLog[] = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]');
  local.unshift(auditItem);
  localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(local.slice(0, 100)));

  try {
    await setDoc(doc(db, 'auditLogs', id), auditItem);
  } catch (e) {
    // silent
  }
}

export async function fetchAuditLogs(limitCount: number = 50): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.slice(0, limitCount).map(d => ({ id: d.id, ...d.data() })) as AuditLog[];
    }
  } catch (e) {
    console.warn('Firestore fetchAuditLogs fallback:', e);
  }
  const local: AuditLog[] = JSON.parse(localStorage.getItem(LOCAL_AUDIT_KEY) || '[]');
  return local.slice(0, limitCount);
}

export async function fetchAllCompanies(): Promise<Company[]> {
  try {
    const snap = await getDocs(query(collection(db, 'companies'), orderBy('createdAt', 'desc')));
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Company[];
    localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(list));
    return list;
  } catch (e) {
    console.warn('Firestore fetchAllCompanies fallback:', e);
  }
  const local: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  return local;
}

export async function updateCompanyProfile(
  companyId: string,
  profile: Partial<Pick<Company, 'name' | 'taxId' | 'phone' | 'email' | 'address' | 'city' | 'website'>>
): Promise<void> {
  const updates: Record<string, any> = {
    updatedAt: new Date().toISOString()
  };
  if (profile.name !== undefined && profile.name.trim() !== '') updates.name = profile.name.trim();
  if (profile.taxId !== undefined) updates.taxId = profile.taxId.trim();
  if (profile.phone !== undefined) updates.phone = profile.phone.trim();
  if (profile.email !== undefined) updates.email = profile.email.trim();
  if (profile.address !== undefined) updates.address = profile.address.trim();
  if (profile.city !== undefined) updates.city = profile.city.trim();
  if (profile.website !== undefined) updates.website = profile.website.trim();

  // Local cache update
  try {
    const local: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
    const idx = local.findIndex(c => c.id === companyId);
    if (idx >= 0) {
      local[idx] = { ...local[idx], ...updates };
      localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(local));
    }
  } catch {
    // ignore local cache errors
  }

  // Firestore update (strictly excludes planId, status, trialEndsAt per firestore.rules)
  try {
    await setDoc(doc(db, 'companies', companyId), updates, { merge: true });
  } catch (e) {
    console.warn('Firestore updateCompanyProfile deferred:', e);
  }
}

export async function updateCompanyStatusAndPlan(
  companyId: string, 
  status?: CompanyStatus, 
  newPlanId?: PlanId, 
  actorEmail: string = 'SuperAdmin'
): Promise<void> {
  const updates: Partial<Company> = { updatedAt: new Date().toISOString() };
  if (status) updates.status = status;
  if (newPlanId) updates.planId = newPlanId;

  // Local update
  const local: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  const idx = local.findIndex(c => c.id === companyId);
  if (idx >= 0) {
    local[idx] = { ...local[idx], ...updates };
    localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(local));
  }

  // Update subscription if plan changed
  if (newPlanId) {
    const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
    const subIdx = localSubs.findIndex(s => s.companyId === companyId);
    if (subIdx >= 0) {
      localSubs[subIdx].planId = newPlanId;
      localSubs[subIdx].updatedAt = new Date().toISOString();
      localStorage.setItem(LOCAL_SUBSCRIPTIONS_KEY, JSON.stringify(localSubs));
    }
  }

  try {
    await updateDoc(doc(db, 'companies', companyId), updates);
    if (newPlanId) {
      await updateDoc(doc(db, 'subscriptions', `sub_${companyId}`), {
        planId: newPlanId,
        updatedAt: new Date().toISOString()
      });
    }

    await logAuditEvent({
      companyId,
      actorUid: 'superadmin',
      actorEmail,
      action: 'ESTADO_O_PLAN_ACTUALIZADO',
      resource: `Empresa ID: ${companyId}`,
      details: `Estado: ${status || 'sin cambio'}, Plan: ${newPlanId || 'sin cambio'}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore updateCompanyStatusAndPlan deferred:', e);
  }
}

export async function extendCompanyTrial(
  companyId: string, 
  additionalDays: number = 15, 
  actorEmail: string = 'SuperAdmin'
): Promise<string> {
  const now = Date.now();
  const localCompanies: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
  const compIndex = localCompanies.findIndex(c => c.id === companyId);
  
  let baseDate = now;
  if (compIndex >= 0 && localCompanies[compIndex].trialEndsAt) {
    const currentEnd = new Date(localCompanies[compIndex].trialEndsAt!).getTime();
    if (currentEnd > now) {
      baseDate = currentEnd;
    }
  }

  const newTrialEndsAt = new Date(baseDate + additionalDays * 24 * 60 * 60 * 1000).toISOString();

  if (compIndex >= 0) {
    localCompanies[compIndex].status = 'trialing';
    localCompanies[compIndex].trialEndsAt = newTrialEndsAt;
    localCompanies[compIndex].trialDays = (localCompanies[compIndex].trialDays || 15) + additionalDays;
    localCompanies[compIndex].updatedAt = new Date().toISOString();
    localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(localCompanies));
  }

  const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
  const subIndex = localSubs.findIndex(s => s.companyId === companyId);
  if (subIndex >= 0) {
    localSubs[subIndex].status = 'trialing';
    localSubs[subIndex].currentPeriodEnd = newTrialEndsAt;
    localSubs[subIndex].updatedAt = new Date().toISOString();
    localStorage.setItem(LOCAL_SUBSCRIPTIONS_KEY, JSON.stringify(localSubs));
  }

  try {
    await updateDoc(doc(db, 'companies', companyId), {
      status: 'trialing',
      trialEndsAt: newTrialEndsAt,
      updatedAt: new Date().toISOString()
    });
    await updateDoc(doc(db, 'subscriptions', `sub_${companyId}`), {
      status: 'trialing',
      currentPeriodEnd: newTrialEndsAt,
      updatedAt: new Date().toISOString()
    });

    await logAuditEvent({
      companyId,
      actorUid: 'superadmin',
      actorEmail,
      action: 'PRUEBA_EXTENDIDA',
      resource: `Empresa ID: ${companyId}`,
      details: `Prueba extendida en ${additionalDays} días. Nueva fecha fin: ${newTrialEndsAt}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore extendCompanyTrial deferred:', e);
  }

  return newTrialEndsAt;
}

export async function fetchAllSubscriptions(): Promise<Subscription[]> {
  try {
    const snap = await getDocs(query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc')));
    if (!snap.empty) {
      return snap.docs.map(d => ({ id: d.id, ...d.data() })) as Subscription[];
    }
  } catch (e) {
    console.warn('Firestore fetchAllSubscriptions fallback:', e);
  }
  const local: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
  return local;
}

export async function deleteCompany(companyId: string, actorEmail: string = 'SuperAdmin'): Promise<void> {
  // 1. Remove from local storage
  try {
    const localCompanies: Company[] = JSON.parse(localStorage.getItem(LOCAL_COMPANIES_KEY) || '[]');
    const filteredCompanies = localCompanies.filter(c => c.id !== companyId);
    localStorage.setItem(LOCAL_COMPANIES_KEY, JSON.stringify(filteredCompanies));

    const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
    const filteredSubs = localSubs.filter(s => s.companyId !== companyId);
    localStorage.setItem(LOCAL_SUBSCRIPTIONS_KEY, JSON.stringify(filteredSubs));

    const localMembers: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
    const filteredMembers = localMembers.filter(m => m.companyId !== companyId);
    localStorage.setItem(LOCAL_MEMBERSHIPS_KEY, JSON.stringify(filteredMembers));

    localStorage.removeItem(`nova_roles_${companyId}`);
    localStorage.removeItem(`nova_company_settings_settings_${companyId}`);

    // If currently active company is the deleted one, reset active company
    if (localStorage.getItem('nova_active_company_id') === companyId) {
      localStorage.setItem('nova_active_company_id', DEFAULT_INITIAL_COMPANY.id);
    }
  } catch (e) {
    console.warn('Local cleanup failed during company deletion:', e);
  }

  // 2. Delete from Firestore
  try {
    // Delete company document
    await deleteDoc(doc(db, 'companies', companyId));

    // Delete subscription document (could be sub_{companyId} or by query)
    try {
      await deleteDoc(doc(db, 'subscriptions', `sub_${companyId}`));
    } catch {}

    // Query and delete any subscriptions matching companyId
    try {
      const subSnap = await getDocs(query(collection(db, 'subscriptions'), where('companyId', '==', companyId)));
      for (const d of subSnap.docs) {
        await deleteDoc(d.ref);
      }
    } catch {}

    // Query and delete memberships for this company
    try {
      const memSnap = await getDocs(query(collection(db, 'memberships'), where('companyId', '==', companyId)));
      for (const d of memSnap.docs) {
        await deleteDoc(d.ref);
      }
    } catch {}

    // Delete company settings document if exists
    try {
      await deleteDoc(doc(db, 'settings', `settings_${companyId}`));
    } catch {}

    // Log audit event
    await logAuditEvent({
      companyId,
      actorUid: 'superadmin',
      actorEmail,
      action: 'EMPRESA_ELIMINADA',
      resource: `Empresa ID: ${companyId}`,
      details: `Empresa eliminada permanentemente por SuperAdmin (${actorEmail}). Suscripción y membresías purgadas.`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore deleteCompany error:', e);
    // Don't re-throw if it was already deleted or offline fallback handled it
  }
}

export async function deleteSubscription(subscriptionId: string, actorEmail: string = 'SuperAdmin'): Promise<void> {
  // 1. Remove from local storage
  try {
    const localSubs: Subscription[] = JSON.parse(localStorage.getItem(LOCAL_SUBSCRIPTIONS_KEY) || '[]');
    const filteredSubs = localSubs.filter(s => s.id !== subscriptionId);
    localStorage.setItem(LOCAL_SUBSCRIPTIONS_KEY, JSON.stringify(filteredSubs));
  } catch (e) {
    console.warn('Local cleanup failed during subscription deletion:', e);
  }

  // 2. Delete from Firestore
  try {
    await deleteDoc(doc(db, 'subscriptions', subscriptionId));

    await logAuditEvent({
      actorUid: 'superadmin',
      actorEmail,
      action: 'SUSCRIPCION_ELIMINADA',
      resource: `Suscripción ID: ${subscriptionId}`,
      details: `Suscripción eliminada por SuperAdmin (${actorEmail}).`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore deleteSubscription error:', e);
  }
}

// -------------------------------------------------------------------
// CUSTOMIZABLE ROLES & PERMISSIONS BY COMPANY (RBAC)
// -------------------------------------------------------------------

const LOCAL_ROLES_PREFIX = 'nova_roles_';

export const DEFAULT_COMPANY_ROLES: CompanyRoleConfig[] = [
  {
    id: 'ADMINISTRADOR',
    name: 'Administrador General',
    description: 'Acceso total y sin restricciones a todos los módulos, gestión de colaboradores, finanzas y configuraciones de la empresa.',
    color: '#2563EB',
    isSystem: true,
    isDefault: false,
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: true,
        expenses: true,
        monthlyExpenses: true,
        inventory: true,
        balance: true,
        reports: true,
        settings: true
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: true,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: true,
        createPayments: true,
        deletePayments: true,
        createExpenses: true,
        deleteExpenses: true,
        adjustInventory: true,
        createPurchases: true,
        manageWarehouses: true,
        createClients: true,
        editClients: true,
        deleteClients: true,
        inviteMembers: true,
        editMemberRoles: true,
        removeMembers: true,
        manageCompanySettings: true
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'FINANCIERO',
    name: 'Administrador Financiero',
    description: 'Control económico integral: emisión de facturas, registro de pagos/abonos, compras, costos directos, gastos fijos y balance.',
    color: '#059669',
    isSystem: false,
    isDefault: false,
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: true,
        expenses: true,
        monthlyExpenses: true,
        inventory: true,
        balance: true,
        reports: true,
        settings: false
      },
      actions: {
        createProjects: false,
        editProjects: false,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: true,
        createPayments: true,
        deletePayments: true,
        createExpenses: true,
        deleteExpenses: true,
        adjustInventory: false,
        createPurchases: true,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'GESTOR_PROYECTOS',
    name: 'Gestor de Proyectos',
    description: 'Coordinación del flujo operativo y Kanban, seguimiento de entregas a clientes y consumo de insumos en el taller.',
    color: '#7C3AED',
    isSystem: false,
    isDefault: false,
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: false,
        payments: false,
        expenses: true,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: false,
        createInvoices: false,
        editInvoices: false,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: true,
        deleteExpenses: false,
        adjustInventory: true,
        createPurchases: false,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'VENDEDOR',
    name: 'Ejecutivo Comercial / Ventas',
    description: 'Gestión de cartera de clientes, creación de presupuestos, órdenes de trabajo y seguimiento a facturación comercial.',
    color: '#D97706',
    isSystem: false,
    isDefault: false,
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: false,
        expenses: false,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: false,
        deleteExpenses: false,
        adjustInventory: false,
        createPurchases: false,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'COLABORADOR',
    name: 'Colaborador / Operativo',
    description: 'Operarios de producción, talleristas e instaladores. Visualizan sus órdenes y actualizan el avance en el Kanban.',
    color: '#0284C7',
    isSystem: false,
    isDefault: true,
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: false,
        invoices: false,
        payments: false,
        expenses: false,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: false,
        editProjects: false,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: false,
        createInvoices: false,
        editInvoices: false,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: false,
        deleteExpenses: false,
        adjustInventory: false,
        createPurchases: false,
        manageWarehouses: false,
        createClients: false,
        editClients: false,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

export async function getCompanyRoles(companyId: string): Promise<CompanyRoleConfig[]> {
  const localKey = `${LOCAL_ROLES_PREFIX}${companyId}`;
  try {
    const snap = await getDoc(doc(db, 'companies', companyId, 'settings', 'roles'));
    if (snap.exists() && snap.data()?.roles) {
      const roles = snap.data().roles as CompanyRoleConfig[];
      localStorage.setItem(localKey, JSON.stringify(roles));
      return roles;
    }
  } catch (e) {
    console.warn('Firestore getCompanyRoles fallback:', e);
  }

  const cached = localStorage.getItem(localKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }

  localStorage.setItem(localKey, JSON.stringify(DEFAULT_COMPANY_ROLES));
  return DEFAULT_COMPANY_ROLES;
}

export async function saveCompanyRole(companyId: string, roleToSave: CompanyRoleConfig, actorEmail: string = 'Administrador'): Promise<void> {
  const currentRoles = await getCompanyRoles(companyId);
  const now = new Date().toISOString();
  
  let updatedRoles: CompanyRoleConfig[];
  const existingIdx = currentRoles.findIndex(r => r.id === roleToSave.id);

  if (existingIdx >= 0) {
    if (roleToSave.isDefault) {
      currentRoles.forEach(r => { if (r.id !== roleToSave.id) r.isDefault = false; });
    }
    currentRoles[existingIdx] = {
      ...roleToSave,
      updatedAt: now
    };
    updatedRoles = [...currentRoles];
  } else {
    if (roleToSave.isDefault) {
      currentRoles.forEach(r => { r.isDefault = false; });
    }
    updatedRoles = [
      ...currentRoles,
      {
        ...roleToSave,
        createdAt: now,
        updatedAt: now
      }
    ];
  }

  const localKey = `${LOCAL_ROLES_PREFIX}${companyId}`;
  localStorage.setItem(localKey, JSON.stringify(updatedRoles));

  try {
    await setDoc(doc(db, 'companies', companyId, 'settings', 'roles'), {
      roles: updatedRoles,
      updatedAt: now,
      updatedBy: actorEmail
    }, { merge: true });

    await logAuditEvent({
      companyId,
      actorUid: 'current-user',
      actorEmail,
      action: existingIdx >= 0 ? 'ROL_MODIFICADO' : 'ROL_CREADO',
      resource: `Rol: ${roleToSave.name} (${roleToSave.id})`,
      details: `Permisos actualizados por ${actorEmail}`,
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore saveCompanyRole deferred:', e);
  }
}

export async function deleteCompanyRole(
  companyId: string, 
  roleId: string, 
  reassignToRoleId?: string, 
  actorEmail: string = 'Administrador'
): Promise<void> {
  const currentRoles = await getCompanyRoles(companyId);
  const target = currentRoles.find(r => r.id === roleId);
  if (!target) return;
  if (target.isSystem) {
    throw new Error('No es posible eliminar el rol base del sistema (Administrador).');
  }

  const updatedRoles = currentRoles.filter(r => r.id !== roleId);

  if (reassignToRoleId) {
    const localMembers: Membership[] = JSON.parse(localStorage.getItem(LOCAL_MEMBERSHIPS_KEY) || '[]');
    let membersUpdated = false;
    for (const m of localMembers) {
      if (m.companyId === companyId && m.role === roleId) {
        m.role = reassignToRoleId as CompanyRole;
        membersUpdated = true;
        try {
          updateDoc(doc(db, 'memberships', m.id), {
            role: reassignToRoleId,
            updatedAt: new Date().toISOString()
          }).catch(() => {});
        } catch {}
      }
    }
    if (membersUpdated) {
      localStorage.setItem(LOCAL_MEMBERSHIPS_KEY, JSON.stringify(localMembers));
    }
  }

  const localKey = `${LOCAL_ROLES_PREFIX}${companyId}`;
  localStorage.setItem(localKey, JSON.stringify(updatedRoles));

  try {
    await setDoc(doc(db, 'companies', companyId, 'settings', 'roles'), {
      roles: updatedRoles,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail
    }, { merge: true });

    await logAuditEvent({
      companyId,
      actorUid: 'current-user',
      actorEmail,
      action: 'ROL_ELIMINADO',
      resource: `Rol: ${target.name} (${roleId})`,
      details: reassignToRoleId ? `Miembros reasignados al rol: ${reassignToRoleId}` : 'Sin reasignación requerida',
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore deleteCompanyRole deferred:', e);
  }
}

export async function resetCompanyRoles(companyId: string, actorEmail: string = 'Administrador'): Promise<CompanyRoleConfig[]> {
  const localKey = `${LOCAL_ROLES_PREFIX}${companyId}`;
  localStorage.setItem(localKey, JSON.stringify(DEFAULT_COMPANY_ROLES));

  try {
    await setDoc(doc(db, 'companies', companyId, 'settings', 'roles'), {
      roles: DEFAULT_COMPANY_ROLES,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail
    }, { merge: true });

    await logAuditEvent({
      companyId,
      actorUid: 'current-user',
      actorEmail,
      action: 'ROLES_RESTABLECIDOS',
      resource: `Roles de la empresa: ${companyId}`,
      details: 'Se restauraron los roles predeterminados del sistema.',
      result: 'success'
    });
  } catch (e) {
    console.warn('Firestore resetCompanyRoles deferred:', e);
  }

  return DEFAULT_COMPANY_ROLES;
}

export function subscribeToCompanyRoles(companyId: string, callback: (roles: CompanyRoleConfig[]) => void): () => void {
  const localKey = `${LOCAL_ROLES_PREFIX}${companyId}`;
  
  const cached = localStorage.getItem(localKey);
  if (cached) {
    try {
      callback(JSON.parse(cached));
    } catch {
      callback(DEFAULT_COMPANY_ROLES);
    }
  } else {
    callback(DEFAULT_COMPANY_ROLES);
  }

  return subscribeWhenAuthenticated(() =>
    onSnapshot(
      doc(db, 'companies', companyId, 'settings', 'roles'),
      (snap) => {
        if (snap.exists() && snap.data()?.roles) {
          const roles = snap.data().roles as CompanyRoleConfig[];
          localStorage.setItem(localKey, JSON.stringify(roles));
          callback(roles);
        }
      },
      (err) => {
        console.warn('subscribeToCompanyRoles snapshot fallback:', err);
      }
    )
  );
}
