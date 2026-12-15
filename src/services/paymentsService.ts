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
import { Payment, PaymentMethod } from '@/src/types';
import { recalculateProject } from './projectsService';
import { updateInvoice } from './invoicesService';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { deduplicatePayments } from '@/src/utils/paymentUtils';
import { logActivity } from './activityService';
import { getLocalPayments, saveLocalPayments } from './localDataStore';

export { deduplicatePayments };

const COLLECTION_NAME = 'payments';

export function subscribeToPayments(callback: (payments: Payment[]) => void, companyId?: string): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  const refreshFromLocal = () => {
    const active = getActiveCompanyId();
    const rawList = getLocalPayments();
    const deduped = deduplicatePayments(rawList);
    if (deduped.length !== rawList.length) {
      saveLocalPayments(deduped);
    }

    const list = deduped.filter(p => 
      p.companyId === active || (!p.companyId && active === 'comp-dh-publicidad')
    );
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    callback(list);
  };

  // 1. Immediately provide local payments (deduplicated)
  refreshFromLocal();

  // 2. Local reactive listeners
  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_payments_updated', onLocalUpdate);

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
          const firestorePayments = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Payment[];

          // Deduplicate payments to guarantee zero double entries
          const deduped = deduplicatePayments(firestorePayments);
          deduped.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          // Strictly cache ONLY the active company's payments in localStorage
          saveLocalPayments(deduped);
          callback(deduped);
        },
        (error) => {
          console.warn('Realtime payments sync fallback:', error);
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
    window.removeEventListener('nova_payments_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function getPayments(companyId?: string): Promise<Payment[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Payment[];
    const deduped = deduplicatePayments(list);
    deduped.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    saveLocalPayments(deduped);
    return deduped;
  } catch {}
  return deduplicatePayments(getLocalPayments()).filter(p => p.companyId === activeCompanyId || (!p.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function getPaymentsByProject(projectId: string, companyId?: string): Promise<Payment[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    if (auth.currentUser) {
      const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
      const snap = await getDocs(q);
      const list = snap.docs
        .map(d => ({ id: d.id, ...d.data() }) as Payment)
        .filter(p => p.projectId === projectId);
      return deduplicatePayments(list);
    }
  } catch {}
  const local = deduplicatePayments(getLocalPayments());
  return local.filter(p => p.projectId === projectId);
}

export interface CreatePaymentInput {
  companyId?: string;
  projectId: string;
  projectName?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  clientId: string;
  clientName?: string;
  date: string;
  amount: number;
  method?: PaymentMethod;
  reference?: string;
  observations?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
}

export async function createPayment(
  input: CreatePaymentInput, 
  userName: string = 'Administrador',
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || input.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const now = new Date().toISOString();
  const amount = Number(input.amount) || 0;
  const paymentId = `pay-${Date.now()}`;

  const newPayment: Payment = {
    id: paymentId,
    companyId: activeCompanyId,
    projectId: input.projectId,
    projectName: input.projectName || '',
    invoiceId: input.invoiceId,
    invoiceNumber: input.invoiceNumber,
    clientId: input.clientId,
    clientName: input.clientName || '',
    date: input.date || now.split('T')[0],
    amount,
    method: input.method || 'Transferencia',
    reference: input.reference || '',
    observations: input.observations || '',
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize,
    createdAt: now,
    createdBy: userName
  };

  const localPayments = getLocalPayments();
  saveLocalPayments([newPayment, ...localPayments]);

  // If an invoice is attached, update its totalPaid
  if (input.invoiceId) {
    const allForInvoice = [newPayment, ...localPayments].filter(p => p.invoiceId === input.invoiceId);
    const totalInvoicePaid = allForInvoice.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    await updateInvoice(input.invoiceId, { totalPaid: totalInvoicePaid }, userName);
  }

  // Recalculate project totals
  await recalculateProject(input.projectId);

  window.dispatchEvent(new CustomEvent('nova_payments_updated', { detail: { companyId: activeCompanyId, paymentId } }));

  // Log activity
  await logActivity(
    'Abono registrado', 
    `Pago de $ ${amount.toLocaleString()} recibido mediante ${input.method} (Ref: ${input.reference || 'N/A'})`, 
    input.projectId, 
    input.projectName, 
    userName
  );

  try {
    await setDoc(doc(db, COLLECTION_NAME, paymentId), cleanFirestoreData(newPayment));
  } catch (error) {
    console.warn('Firestore setDoc payment error:', error);
  }

  return paymentId;
}

export async function deletePayment(id: string, projectId: string, amount: number, invoiceId?: string, userName?: string): Promise<void> {
  const localPayments = getLocalPayments();
  saveLocalPayments(localPayments.filter(p => p.id !== id));

  window.dispatchEvent(new CustomEvent('nova_payments_updated', { detail: { paymentId: id } }));

  if (invoiceId) {
    const remaining = localPayments.filter(p => p.id !== id && p.invoiceId === invoiceId);
    const totalInvoicePaid = remaining.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    await updateInvoice(invoiceId, { totalPaid: totalInvoicePaid }, userName);
  }

  await recalculateProject(projectId);

  await logActivity('Abono anulado', `Se eliminó un pago de $ ${amount.toLocaleString()}`, projectId, undefined, userName);

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.warn('Firestore deleteDoc payment error:', error);
  }
}
