import { 
  collection, 
  doc, 
  setDoc, 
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
import { Invoice, InvoiceItem } from '@/src/types';
import { calculateBalance, determineInvoiceStatus } from '@/src/utils/calculations';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { logActivity } from './activityService';
import { getLocalInvoices, saveLocalInvoices } from './localDataStore';
import { deductInventoryForInvoice } from './inventoryService';

const COLLECTION_NAME = 'invoices';

export function subscribeToInvoices(callback: (invoices: Invoice[]) => void, companyId?: string): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  const refreshFromLocal = () => {
    const active = getActiveCompanyId();
    const local = getLocalInvoices()
      .filter(inv => inv.companyId === active || (!inv.companyId && active === 'comp-dh-publicidad'))
      .map(inv => ({
        ...inv,
        status: determineInvoiceStatus(inv.value, inv.totalPaid, inv.dueDate)
      }));
    local.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    callback(local);
  };

  // 1. Immediately provide local invoices
  refreshFromLocal();

  // 2. Local reactive listeners
  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_invoices_updated', onLocalUpdate);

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
          const firestoreInvoices = snapshot.docs.map(doc => {
            const data = doc.data() as Omit<Invoice, 'id'>;
            return {
              id: doc.id,
              ...data,
              status: determineInvoiceStatus(data.value, data.totalPaid, data.dueDate)
            };
          }) as Invoice[];

          firestoreInvoices.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          // Strictly cache ONLY the active company's invoices in localStorage
          saveLocalInvoices(firestoreInvoices);
          callback(firestoreInvoices);
        },
        (error) => {
          console.warn('Realtime invoices sync fallback:', error);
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
    window.removeEventListener('nova_invoices_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function getInvoices(companyId?: string): Promise<Invoice[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(doc => {
      const data = doc.data() as Omit<Invoice, 'id'>;
      return {
        id: doc.id,
        ...data,
        status: determineInvoiceStatus(data.value, data.totalPaid, data.dueDate)
      };
    }) as Invoice[];
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    saveLocalInvoices(list);
    return list;
  } catch {}
  return getLocalInvoices().filter(i => i.companyId === activeCompanyId || (!i.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function getInvoicesByProject(projectId: string, companyId?: string): Promise<Invoice[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    if (auth.currentUser) {
      const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
      const snap = await getDocs(q);
      return snap.docs
        .map(d => {
          const data = d.data() as Omit<Invoice, 'id'>;
          return {
            id: d.id,
            ...data,
            status: determineInvoiceStatus(data.value, data.totalPaid, data.dueDate)
          } as Invoice;
        })
        .filter(inv => inv.projectId === projectId);
    }
  } catch {}
  const local = getLocalInvoices();
  return local.filter(i => i.projectId === projectId);
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  try {
    if (auth.currentUser) {
      const snap = await getDoc(doc(db, COLLECTION_NAME, id));
      if (snap.exists()) {
        const data = snap.data() as Omit<Invoice, 'id'>;
        return {
          id: snap.id,
          ...data,
          status: determineInvoiceStatus(data.value, data.totalPaid, data.dueDate)
        } as Invoice;
      }
    }
  } catch {}
  const local = getLocalInvoices();
  return local.find(i => i.id === id) || null;
}

export interface CreateInvoiceInput {
  companyId?: string;
  invoiceNumber: string;
  projectId: string;
  projectName?: string;
  clientId: string;
  clientName?: string;
  date: string;
  dueDate: string;
  value: number;
  observations?: string;
  items?: InvoiceItem[];
  inventoryDeducted?: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
}

export async function createInvoice(
  input: CreateInvoiceInput, 
  userName: string = 'Administrador',
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || input.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const now = new Date().toISOString();
  const value = Number(input.value) || 0;
  const totalPaid = 0;
  const balance = calculateBalance(value, totalPaid);
  const status = determineInvoiceStatus(value, totalPaid, input.dueDate);
  const invoiceId = `inv-${Date.now()}`;

  const newInvoice: Invoice = {
    id: invoiceId,
    companyId: activeCompanyId,
    invoiceNumber: input.invoiceNumber,
    projectId: input.projectId,
    projectName: input.projectName || '',
    clientId: input.clientId,
    clientName: input.clientName || '',
    date: input.date || now.split('T')[0],
    dueDate: input.dueDate || input.date || now.split('T')[0],
    value,
    totalPaid,
    balance,
    status,
    observations: input.observations || '',
    items: input.items,
    inventoryDeducted: input.inventoryDeducted ?? false,
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize,
    createdAt: now,
    updatedAt: now
  };

  const local = getLocalInvoices();
  saveLocalInvoices([newInvoice, ...local]);

  window.dispatchEvent(new CustomEvent('nova_invoices_updated', { detail: { companyId: activeCompanyId, invoiceId } }));

  await logActivity('Factura creada', `Se generó la factura ${input.invoiceNumber}`, input.projectId, input.projectName, userName);

  // Safe one-time inventory deduction if items are attached and deduction requested
  if (input.inventoryDeducted && input.items && input.items.length > 0) {
    try {
      await deductInventoryForInvoice(invoiceId, input.invoiceNumber, input.items, userName, activeCompanyId);
    } catch (err) {
      console.warn('deductInventoryForInvoice non-fatal error:', err);
    }
  }

  try {
    await setDoc(doc(db, COLLECTION_NAME, invoiceId), cleanFirestoreData(newInvoice));
  } catch (error) {
    console.warn('Firestore setDoc invoice error:', error);
  }

  return invoiceId;
}

export async function updateInvoice(id: string, data: Partial<Invoice>, userName?: string): Promise<void> {
  const local = getLocalInvoices();
  const existing = local.find(i => i.id === id);

  const value = data.value !== undefined ? Number(data.value) : (existing?.value || 0);
  const totalPaid = data.totalPaid !== undefined ? Number(data.totalPaid) : (existing?.totalPaid || 0);
  const dueDate = data.dueDate || existing?.dueDate || '';

  const balance = calculateBalance(value, totalPaid);
  const status = determineInvoiceStatus(value, totalPaid, dueDate);

  saveLocalInvoices(
    local.map(i => i.id === id ? {
      ...i,
      ...data,
      value,
      totalPaid,
      balance,
      status,
      updatedAt: new Date().toISOString()
    } : i)
  );

  window.dispatchEvent(new CustomEvent('nova_invoices_updated', { detail: { invoiceId: id } }));

  await logActivity('Factura actualizada', `Se actualizó la factura ${data.invoiceNumber || existing?.invoiceNumber || id}`, existing?.projectId, existing?.projectName, userName);

  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), cleanFirestoreData({
      ...data,
      value,
      totalPaid,
      balance,
      status,
      updatedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn('Firestore updateDoc invoice error:', error);
  }
}

export async function deleteInvoice(id: string, invoiceNumber?: string, userName?: string): Promise<void> {
  const local = getLocalInvoices();
  saveLocalInvoices(local.filter(i => i.id !== id));

  window.dispatchEvent(new CustomEvent('nova_invoices_updated', { detail: { invoiceId: id } }));

  await logActivity('Factura eliminada', `Se eliminó la factura ${invoiceNumber || id}`, undefined, undefined, userName);

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.warn('Firestore deleteDoc invoice error:', error);
  }
}
