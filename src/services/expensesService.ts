import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  getDocs, 
  query, 
  orderBy, 
  where,
  onSnapshot 
} from 'firebase/firestore';
import { db, auth, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { Expense, ExpenseCategory } from '@/src/types';
import { recalculateProject } from './projectsService';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { logActivity } from './activityService';
import { getLocalExpenses, saveLocalExpenses } from './localDataStore';

const COLLECTION_NAME = 'expenses';

export function subscribeToExpenses(callback: (expenses: Expense[]) => void, companyId?: string): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  const refreshFromLocal = () => {
    const active = getActiveCompanyId();
    const list = getLocalExpenses().filter(e => 
      e.companyId === active || (!e.companyId && active === 'comp-dh-publicidad')
    );
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    callback(list);
  };

  // 1. Immediately provide local expenses
  refreshFromLocal();

  // 2. Local reactive listeners
  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_expenses_updated', onLocalUpdate);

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
          const firestoreExpenses = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Expense[];

          firestoreExpenses.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          // Strictly cache ONLY the active company's expenses in localStorage
          saveLocalExpenses(firestoreExpenses);
          callback(firestoreExpenses);
        },
        (error) => {
          console.warn('Realtime expenses sync fallback:', error);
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
    window.removeEventListener('nova_expenses_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function getExpenses(companyId?: string): Promise<Expense[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Expense[];
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    saveLocalExpenses(list);
    return list;
  } catch {}
  return getLocalExpenses().filter(e => e.companyId === activeCompanyId || (!e.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function getExpensesByProject(projectId: string, companyId?: string): Promise<Expense[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    if (auth.currentUser) {
      const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
      const snap = await getDocs(q);
      return snap.docs
        .map(d => ({ id: d.id, ...d.data() }) as Expense)
        .filter(e => e.projectId === projectId);
    }
  } catch {}
  const local = getLocalExpenses();
  return local.filter(e => e.projectId === projectId);
}

export interface CreateExpenseInput {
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
}

export async function createExpense(
  input: CreateExpenseInput, 
  userName: string = 'Administrador',
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || input.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const now = new Date().toISOString();
  const amount = Number(input.amount) || 0;
  const expenseId = `exp-${Date.now()}`;

  const newExpense: Expense = {
    id: expenseId,
    companyId: activeCompanyId,
    projectId: input.projectId,
    projectName: input.projectName || '',
    date: input.date || now.split('T')[0],
    category: input.category,
    description: input.description,
    provider: input.provider || '',
    amount,
    paymentMethod: input.paymentMethod || 'Transferencia',
    observations: input.observations || '',
    createdAt: now,
    createdBy: userName
  };

  const local = getLocalExpenses();
  saveLocalExpenses([newExpense, ...local]);

  // Recalculate project totals
  await recalculateProject(input.projectId);

  window.dispatchEvent(new CustomEvent('nova_expenses_updated', { detail: { companyId: activeCompanyId, expenseId } }));

  await logActivity(
    'Costo agregado', 
    `Costo de $ ${amount.toLocaleString()} registrado en categoría ${input.category}: ${input.description}`, 
    input.projectId, 
    input.projectName, 
    userName
  );

  try {
    await setDoc(doc(db, COLLECTION_NAME, expenseId), cleanFirestoreData(newExpense));
  } catch (error) {
    console.warn('Firestore setDoc expense error:', error);
  }

  return expenseId;
}

export async function deleteExpense(id: string, projectId: string, amount: number, description?: string, userName?: string): Promise<void> {
  const local = getLocalExpenses();
  saveLocalExpenses(local.filter(e => e.id !== id));

  window.dispatchEvent(new CustomEvent('nova_expenses_updated', { detail: { expenseId: id } }));

  await recalculateProject(projectId);

  await logActivity(
    'Costo eliminado', 
    `Se eliminó un costo de $ ${amount.toLocaleString()}: ${description || ''}`, 
    projectId, 
    undefined, 
    userName
  );

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.warn('Firestore deleteDoc expense error:', error);
  }
}
