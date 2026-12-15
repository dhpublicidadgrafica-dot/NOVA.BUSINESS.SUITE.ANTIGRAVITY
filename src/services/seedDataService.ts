import { 
  collection, 
  getDocs, 
  setDoc,
  updateDoc,
  deleteDoc, 
  doc,
  getDoc,
  query,
  where
} from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { 
  resetAllLocalData, 
  clearAllLocalData, 
  getLocalProjects,
  INITIAL_CLIENTS,
  INITIAL_PROJECTS,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_EXPENSES,
  INITIAL_LOGS
} from './localDataStore';
import { DEFAULT_INITIAL_COMPANY, DEFAULT_PLANS } from './saasService';

const INITIALIZED_FLAG = 'nova_initialized';
const MIGRATED_FLAG = 'nova_saas_migrated';

export async function hasExistingData(): Promise<boolean> {
  const isInit = localStorage.getItem(INITIALIZED_FLAG);
  if (isInit === 'true') {
    return true;
  }
  const local = getLocalProjects();
  if (local.length > 0) {
    return true;
  }

  // Check if Firestore already has projects for the active company created from another device
  try {
    const activeCompanyId = localStorage.getItem('nova_active_company_id');
    if (activeCompanyId) {
      const snap = await getDocs(query(collection(db, 'projects'), where('companyId', '==', activeCompanyId)));
      if (!snap.empty) {
        localStorage.setItem(INITIALIZED_FLAG, 'true');
        return true;
      }
    }
  } catch (e) {
    console.warn('Could not check remote projects:', e);
  }

  return false;
}

export async function seedDemoData(companyId: string = DEFAULT_INITIAL_COMPANY.id): Promise<void> {
  localStorage.setItem(INITIALIZED_FLAG, 'true');
  // Always reset local storage demo data immediately
  resetAllLocalData();

  // Sync to Firestore for multi-device initial state with companyId
  try {
    // 1. Ensure default company, subscription, and plans exist in Firestore
    await setDoc(doc(db, 'companies', DEFAULT_INITIAL_COMPANY.id), DEFAULT_INITIAL_COMPANY, { merge: true });
    
    for (const plan of DEFAULT_PLANS) {
      await setDoc(doc(db, 'plans', plan.planId), plan, { merge: true });
    }

    await setDoc(doc(db, 'subscriptions', `sub_${DEFAULT_INITIAL_COMPANY.id}`), {
      id: `sub_${DEFAULT_INITIAL_COMPANY.id}`,
      companyId: DEFAULT_INITIAL_COMPANY.id,
      planId: 'plan-business',
      status: 'active',
      billingInterval: 'monthly',
      currentPeriodStart: new Date().toISOString(),
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      provider: 'manual',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // 2. Seed operational collections
    for (const client of INITIAL_CLIENTS) {
      await setDoc(doc(db, 'clients', client.id), { ...client, companyId });
    }
    for (const project of INITIAL_PROJECTS) {
      await setDoc(doc(db, 'projects', project.id), { ...project, companyId });
    }
    for (const inv of INITIAL_INVOICES) {
      await setDoc(doc(db, 'invoices', inv.id), { ...inv, companyId });
    }
    for (const pay of INITIAL_PAYMENTS) {
      await setDoc(doc(db, 'payments', pay.id), { ...pay, companyId });
    }
    for (const exp of INITIAL_EXPENSES) {
      await setDoc(doc(db, 'expenses', exp.id), { ...exp, companyId });
    }
    for (const log of INITIAL_LOGS) {
      await setDoc(doc(db, 'activityLogs', log.id), { ...log, companyId });
    }
  } catch (e) {
    console.warn('Firestore seed deferred (offline or network):', e);
  }
}

/**
 * Migration strategy: safely assigns companyId to any existing unassociated records
 * without duplicates, preserving 100% of user data.
 */
export async function migrateLegacyDataToCompany(targetCompanyId: string = DEFAULT_INITIAL_COMPANY.id): Promise<number> {
  const isMigrated = localStorage.getItem(MIGRATED_FLAG);
  if (isMigrated === 'true') return 0;

  let totalUpdated = 0;

  try {
    // 1. Ensure primary company exists
    const compDoc = await getDoc(doc(db, 'companies', targetCompanyId));
    if (!compDoc.exists()) {
      await setDoc(doc(db, 'companies', targetCompanyId), DEFAULT_INITIAL_COMPANY);
      await setDoc(doc(db, 'subscriptions', `sub_${targetCompanyId}`), {
        id: `sub_${targetCompanyId}`,
        companyId: targetCompanyId,
        planId: 'plan-business',
        status: 'active',
        billingInterval: 'monthly',
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        provider: 'manual',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }

    // 2. Ensure plans exist
    for (const plan of DEFAULT_PLANS) {
      await setDoc(doc(db, 'plans', plan.planId), plan, { merge: true });
    }

    // 3. Migrate operational collections
    const collectionsToMigrate = [
      'projects',
      'clients',
      'invoices',
      'payments',
      'expenses',
      'monthlyExpenses',
      'expenseTemplates',
      'activityLogs'
    ];

    for (const colName of collectionsToMigrate) {
      const snap = await getDocs(collection(db, colName));
      for (const d of snap.docs) {
        const data = d.data();
        if (!data.companyId) {
          await updateDoc(doc(db, colName, d.id), { companyId: targetCompanyId });
          totalUpdated++;
        }
      }
    }

    localStorage.setItem(MIGRATED_FLAG, 'true');
    console.log(`[SaaS Migration] Migrated ${totalUpdated} legacy documents to company: ${targetCompanyId}`);
  } catch (e) {
    console.warn('Legacy data migration postponed or partial:', e);
  }

  return totalUpdated;
}

export async function clearAllData(companyId?: string): Promise<void> {
  localStorage.setItem(INITIALIZED_FLAG, 'true');
  clearAllLocalData();

  try {
    const collections = [
      'projects',
      'clients',
      'invoices',
      'payments',
      'expenses',
      'monthlyExpenses',
      'expenseTemplates',
      'activityLogs',
      'inventoryProducts',
      'inventoryCategories',
      'inventoryMovements',
      'inventorySuppliers',
      'inventoryPurchases',
      'inventoryWarehouses'
    ];
    for (const colName of collections) {
      const qRef = companyId
        ? query(collection(db, colName), where('companyId', '==', companyId))
        : collection(db, colName);
      const snap = await getDocs(qRef);
      for (const docItem of snap.docs) {
        const data = docItem.data();
        if (!companyId || data.companyId === companyId) {
          await deleteDoc(doc(db, colName, docItem.id));
        }
      }
    }
  } catch (e) {
    console.warn('Firestore clear error:', e);
  }
}
