import { 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc,
  getDocs, 
  query, 
  orderBy, 
  where, 
  onSnapshot 
} from 'firebase/firestore';
import { db, auth, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { MonthlyExpense, MonthlyExpenseTemplate, MonthlyExpenseStatus } from '@/src/types';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { logActivity } from './activityService';
import { 
  getLocalMonthlyExpenses, 
  saveLocalMonthlyExpenses, 
  getLocalExpenseTemplates, 
  saveLocalExpenseTemplates 
} from './localDataStore';

const COLLECTION_NAME = 'monthlyExpenses';
const TEMPLATES_COLLECTION = 'expenseTemplates';

// Helper to determine status dynamically based on current date
export function determineMonthlyExpenseStatus(
  status: MonthlyExpenseStatus, 
  dueDate: string
): MonthlyExpenseStatus {
  if (status === 'PAGADO') return 'PAGADO';
  
  const today = new Date().toISOString().split('T')[0];
  if (dueDate && dueDate < today) {
    return 'VENCIDO';
  }
  return 'PENDIENTE';
}

export function subscribeToMonthlyExpenses(
  callback: (expenses: MonthlyExpense[]) => void,
  monthYearFilter?: string,
  companyId?: string
): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  // 1. Immediately provide local data filtered by company
  const processList = (list: MonthlyExpense[]) => {
    const active = getActiveCompanyId();
    const updated = list
      .filter(item => item.companyId === active || (!item.companyId && active === 'comp-dh-publicidad'))
      .map(item => ({
        ...item,
        status: determineMonthlyExpenseStatus(item.status, item.dueDate)
      }));
    if (monthYearFilter) {
      return updated.filter(item => item.monthYear === monthYearFilter);
    }
    return updated;
  };

  const refreshFromLocal = () => {
    callback(processList(getLocalMonthlyExpenses()));
  };

  refreshFromLocal();

  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_monthly_expenses_updated', onLocalUpdate);

  let unsubscribeSnapshot: (() => void) | null = null;
  let isDisposed = false;

  const attachCloud = () => {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
    if (isDisposed) return;

    const active = getActiveCompanyId();
    unsubscribeSnapshot = subscribeWhenAuthenticated(() => {
      const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', active));
      return onSnapshot(
        q,
        (snapshot) => {
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const expenses = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as MonthlyExpense[];
          expenses.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
          saveLocalMonthlyExpenses(expenses);
          callback(processList(expenses));
        },
        (error) => {
          console.warn('Realtime monthly expenses sync fallback:', error);
        }
      );
    });
  };

  attachCloud();

  const onCompanySwitch = () => {
    refreshFromLocal();
    if (!companyId) {
      attachCloud();
    }
  };
  window.addEventListener('nova_company_switched', onCompanySwitch);

  return () => {
    isDisposed = true;
    window.removeEventListener('nova_monthly_expenses_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function createMonthlyExpense(
  data: Omit<MonthlyExpense, 'id' | 'createdAt' | 'updatedAt'>,
  userName: string = 'Administrador',
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || data.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const now = new Date().toISOString();
  const id = `mexp-${Date.now()}`;

  const newExpense: MonthlyExpense = {
    id,
    ...data,
    companyId: activeCompanyId,
    status: determineMonthlyExpenseStatus(data.status, data.dueDate),
    createdAt: now,
    updatedAt: now,
    createdBy: userName
  };

  // 1. Save locally
  const current = getLocalMonthlyExpenses();
  saveLocalMonthlyExpenses([newExpense, ...current]);
  window.dispatchEvent(new CustomEvent('nova_monthly_expenses_updated', { detail: { companyId: activeCompanyId, id } }));

  await logActivity(
    'Gasto mensual registrado', 
    `Se programó el gasto: ${data.name} por valor de $${Number(data.amount).toLocaleString('es-CO')}`, 
    undefined, 
    undefined, 
    userName
  );

  // 2. Sync to Firestore for real-time broadcast across all devices
  try {
    await setDoc(doc(db, COLLECTION_NAME, id), cleanFirestoreData(newExpense));
  } catch (error) {
    console.warn('Firestore monthlyExpense sync postponed:', error);
  }

  return id;
}

export async function updateMonthlyExpense(
  id: string,
  updates: Partial<MonthlyExpense>,
  userName: string = 'Administrador'
): Promise<void> {
  const now = new Date().toISOString();
  const current = getLocalMonthlyExpenses();
  const index = current.findIndex(e => e.id === id);

  if (index !== -1) {
    const updatedItem = {
      ...current[index],
      ...updates,
      status: determineMonthlyExpenseStatus(
        updates.status || current[index].status,
        updates.dueDate || current[index].dueDate
      ),
      updatedAt: now
    };
    current[index] = updatedItem;
    saveLocalMonthlyExpenses([...current]);
    window.dispatchEvent(new CustomEvent('nova_monthly_expenses_updated', { detail: { id } }));
  }

  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, cleanFirestoreData({
      ...updates,
      updatedAt: now
    }));
  } catch (error) {
    console.warn('Firestore monthlyExpense update deferred:', error);
  }
}

export async function markMonthlyExpenseAsPaid(
  id: string,
  paymentData: {
    paidDate: string;
    paidAmount: number;
    paymentMethod: string;
    paymentReference?: string;
    notes?: string;
  },
  userName: string = 'Administrador'
): Promise<void> {
  const now = new Date().toISOString();
  const current = getLocalMonthlyExpenses();
  let item = current.find(e => e.id === id);

  if (!item && auth.currentUser) {
    try {
      const snap = await getDoc(doc(db, COLLECTION_NAME, id));
      if (snap.exists()) {
        item = { id: snap.id, ...snap.data() } as MonthlyExpense;
      }
    } catch {}
  }

  if (!item) return;

  const updates: Partial<MonthlyExpense> = {
    status: 'PAGADO',
    paidDate: paymentData.paidDate || now.split('T')[0],
    paidAmount: Number(paymentData.paidAmount) || item.amount,
    paymentMethod: paymentData.paymentMethod || 'Transferencia',
    paymentReference: paymentData.paymentReference || '',
    notes: paymentData.notes ? `${item.notes || ''} | Pago: ${paymentData.notes}`.trim() : item.notes,
    updatedAt: now
  };

  const existsLocally = current.some(e => e.id === id);
  const updatedList = existsLocally
    ? current.map(e => e.id === id ? { ...e, ...updates } : e)
    : [{ ...item, ...updates }, ...current];
  saveLocalMonthlyExpenses(updatedList);
  window.dispatchEvent(new CustomEvent('nova_monthly_expenses_updated', { detail: { id } }));

  await logActivity(
    'Pago de gasto mensual', 
    `Se marcó como PAGADO el gasto: ${item.name} ($${Number(updates.paidAmount).toLocaleString('es-CO')})`, 
    undefined, 
    undefined, 
    userName
  );

  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, cleanFirestoreData(updates));
  } catch (error) {
    console.warn('Firestore markMonthlyExpenseAsPaid update deferred:', error);
  }
}

export async function deleteMonthlyExpense(
  id: string,
  userName: string = 'Administrador'
): Promise<void> {
  const current = getLocalMonthlyExpenses();
  const target = current.find(e => e.id === id);
  saveLocalMonthlyExpenses(current.filter(e => e.id !== id));
  window.dispatchEvent(new CustomEvent('nova_monthly_expenses_updated', { detail: { id } }));

  if (target) {
    await logActivity(
      'Gasto mensual eliminado', 
      `Se eliminó el gasto: ${target.name}`, 
      undefined, 
      undefined, 
      userName
    );
  }

  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.warn('Firestore deleteMonthlyExpense deferred:', error);
  }
}

// Templates management
export function getExpenseTemplates(companyId?: string): MonthlyExpenseTemplate[] {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  return getLocalExpenseTemplates().filter(t => t.companyId === activeCompanyId || (!t.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export function subscribeToExpenseTemplates(
  callback: (templates: MonthlyExpenseTemplate[]) => void,
  companyId?: string
): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  callback(getExpenseTemplates(getActiveCompanyId()));

  let unsubscribeSnapshot: (() => void) | null = null;
  let isDisposed = false;

  const attachCloud = () => {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
    if (isDisposed) return;

    const active = getActiveCompanyId();
    unsubscribeSnapshot = subscribeWhenAuthenticated(() => {
      const q = query(collection(db, TEMPLATES_COLLECTION), where('companyId', '==', active));
      return onSnapshot(
        q,
        (snapshot) => {
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as MonthlyExpenseTemplate[];
          saveLocalExpenseTemplates(list);
          callback(list);
        },
        (error) => {
          console.warn('Realtime expense templates sync fallback:', error);
        }
      );
    });
  };

  attachCloud();

  const onCompanySwitch = () => {
    callback(getExpenseTemplates(getActiveCompanyId()));
    if (!companyId) {
      attachCloud();
    }
  };
  window.addEventListener('nova_company_switched', onCompanySwitch);

  return () => {
    isDisposed = true;
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function saveExpenseTemplate(template: MonthlyExpenseTemplate, companyId?: string): Promise<void> {
  const activeCompanyId = companyId || template.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const tplWithCompany: MonthlyExpenseTemplate = { ...template, companyId: activeCompanyId };
  const templates = getLocalExpenseTemplates();
  const existingIndex = templates.findIndex(t => t.id === template.id);
  if (existingIndex >= 0) {
    templates[existingIndex] = tplWithCompany;
  } else {
    templates.push(tplWithCompany);
  }
  saveLocalExpenseTemplates(templates);

  try {
    await setDoc(doc(db, TEMPLATES_COLLECTION, template.id), cleanFirestoreData(tplWithCompany));
  } catch (e) {
    console.warn('Firestore template save deferred:', e);
  }
}

export async function deleteExpenseTemplate(id: string): Promise<void> {
  const templates = getLocalExpenseTemplates();
  saveLocalExpenseTemplates(templates.filter(t => t.id !== id));
  try {
    await deleteDoc(doc(db, TEMPLATES_COLLECTION, id));
  } catch (e) {
    console.warn('Firestore template delete deferred:', e);
  }
}

// Generate expenses for a target month from active templates
export async function generateExpensesFromTemplates(
  monthYear: string, // "YYYY-MM"
  userName: string = 'Administrador',
  companyId?: string
): Promise<{ createdCount: number; skippedCount: number }> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const templates = getExpenseTemplates(activeCompanyId).filter(t => t.active);
  const currentExpenses = getLocalMonthlyExpenses().filter(e => e.companyId === activeCompanyId || (!e.companyId && activeCompanyId === 'comp-dh-publicidad'));

  let createdCount = 0;
  let skippedCount = 0;
  const newItems: MonthlyExpense[] = [];
  const now = new Date().toISOString();

  for (const tpl of templates) {
    // Check if an expense with similar name already exists in this month
    const exists = currentExpenses.some(
      e => e.monthYear === monthYear && e.name.toLowerCase().trim() === tpl.name.toLowerCase().trim()
    );

    if (exists) {
      skippedCount++;
      continue;
    }

    // Format due date: YYYY-MM-DD
    const dayStr = String(Math.min(Math.max(tpl.dueDay, 1), 28)).padStart(2, '0');
    const dueDate = `${monthYear}-${dayStr}`;

    const newExpense: MonthlyExpense = {
      id: `mexp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      companyId: activeCompanyId,
      name: tpl.name,
      category: tpl.category,
      provider: tpl.provider || '',
      monthYear,
      dueDate,
      amount: tpl.defaultAmount,
      status: determineMonthlyExpenseStatus('PENDIENTE', dueDate),
      isRecurring: true,
      recurringDay: tpl.dueDay,
      notes: tpl.notes || 'Generado automáticamente desde plantilla recurrente',
      createdAt: now,
      updatedAt: now,
      createdBy: userName
    };

    newItems.push(newExpense);
    createdCount++;

    try {
      await setDoc(doc(db, COLLECTION_NAME, newExpense.id), cleanFirestoreData(newExpense));
    } catch (e) {
      // Silently keep local store intact
    }
  }

  if (newItems.length > 0) {
    const all = getLocalMonthlyExpenses();
    saveLocalMonthlyExpenses([...newItems, ...all]);
    window.dispatchEvent(new CustomEvent('nova_monthly_expenses_updated', { detail: { companyId: activeCompanyId } }));
    await logActivity(
      'Generación de gastos mensuales', 
      `Se generaron ${createdCount} gastos operativos para el periodo ${monthYear}`, 
      undefined, 
      undefined, 
      userName
    );
  }

  return { createdCount, skippedCount };
}
