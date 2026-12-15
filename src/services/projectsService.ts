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
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth, subscribeWhenAuthenticated, handleFirestoreError, OperationType } from '@/src/config/firebase';
import { Project, ProjectStatus, Expense, Payment } from '@/src/types';
import { calculateProfit, calculateProfitMargin, calculateBalance, determineInvoiceStatus } from '@/src/utils/calculations';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { deduplicatePayments } from '@/src/utils/paymentUtils';
import { logActivity } from './activityService';
import { 
  getLocalProjects, 
  saveLocalProjects, 
  getLocalInvoices, 
  saveLocalInvoices, 
  getLocalPayments, 
  saveLocalPayments,
  getLocalExpenses
} from './localDataStore';

const COLLECTION_NAME = 'projects';

export function subscribeToProjects(callback: (projects: Project[]) => void, companyId?: string): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  
  const refreshFromLocal = () => {
    const active = getActiveCompanyId();
    const list = getLocalProjects().filter(p => 
      p.companyId === active || (!p.companyId && active === 'comp-dh-publicidad')
    );
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    callback(list);
  };

  // 1. Immediately provide local/cached data filtered by active company
  refreshFromLocal();

  // 2. Listen to local event dispatches for instantaneous multi-tenant reactivity
  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_projects_updated', onLocalUpdate);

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
          const firestoreProjects = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Project[];

          firestoreProjects.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          // Strictly cache ONLY the active company's projects in localStorage
          saveLocalProjects(firestoreProjects);
          callback(firestoreProjects);
        },
        (error) => {
          console.warn('Realtime projects sync fallback:', error);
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
    window.removeEventListener('nova_projects_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function getProjects(companyId?: string): Promise<Project[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Project[];
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    saveLocalProjects(list);
    return list;
  } catch (e) {}
  return getLocalProjects().filter(p => p.companyId === activeCompanyId || (!p.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function getProjectById(id: string): Promise<Project | null> {
  try {
    if (auth.currentUser) {
      const docRef = doc(db, COLLECTION_NAME, id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as Project;
      }
    }
  } catch (e) {}
  const localList = getLocalProjects();
  return localList.find(p => p.id === id) || null;
}

export interface CreateProjectInput {
  name: string;
  companyId?: string;
  type?: 'project' | 'sale';
  clientId: string;
  clientName?: string;
  date: string;
  description?: string;
  invoiceValue: number;
  totalCosts?: number;
  initialPaid?: number;
  deliveryDate?: string;
  status: ProjectStatus;
  responsible?: string;
  observations?: string;
  items?: any[];
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
}

export async function createProject(
  input: CreateProjectInput, 
  userName: string = 'Administrador',
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || input.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const invoiceValue = Number(input.invoiceValue) || 0;
  const totalCosts = Number(input.totalCosts) || 0;
  const totalPaid = Number(input.initialPaid) || 0;

  const profit = calculateProfit(invoiceValue, totalCosts);
  const profitMargin = calculateProfitMargin(profit, invoiceValue);
  const balance = calculateBalance(invoiceValue, totalPaid);
  const now = new Date().toISOString();
  const projectId = `proj-${Date.now()}`;

  const newProject: Project = {
    id: projectId,
    companyId: activeCompanyId,
    type: input.type || 'project',
    date: input.date || now.split('T')[0],
    name: input.name,
    clientId: input.clientId,
    clientName: input.clientName || '',
    description: input.description || '',
    invoiceValue,
    totalCosts,
    totalPaid,
    balance,
    profit,
    profitMargin,
    deliveryDate: input.deliveryDate || '',
    status: input.status || 'DISEÑO',
    responsible: input.responsible || userName,
    observations: input.observations || '',
    items: input.items || [],
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize,
    createdAt: now,
    updatedAt: now,
    createdBy: userName
  };

  // 1. Save locally immediately
  const localProjects = getLocalProjects();
  saveLocalProjects([newProject, ...localProjects]);

  // Create invoice locally
  const invoiceNumber = `FAC-${Math.floor(1000 + Math.random() * 9000)}`;
  const localInvoices = getLocalInvoices();
  const newInvoice = {
    id: `inv-${Date.now()}`,
    companyId: activeCompanyId,
    invoiceNumber,
    projectId,
    projectName: input.name,
    clientId: input.clientId,
    clientName: input.clientName || '',
    date: input.date || now.split('T')[0],
    dueDate: input.deliveryDate || input.date || now.split('T')[0],
    value: invoiceValue,
    totalPaid,
    balance,
    status: determineInvoiceStatus(invoiceValue, totalPaid, input.deliveryDate),
    observations: 'Factura generada al crear el proyecto',
    createdAt: now,
    updatedAt: now
  };
  saveLocalInvoices([newInvoice, ...localInvoices]);

  let initialPayment: Payment | null = null;
  if (totalPaid > 0) {
    const paymentId = `pay-${Date.now()}`;
    initialPayment = {
      id: paymentId,
      companyId: activeCompanyId,
      projectId,
      projectName: input.name,
      invoiceId: newInvoice.id,
      invoiceNumber,
      clientId: input.clientId,
      clientName: input.clientName || '',
      date: input.date || now.split('T')[0],
      amount: totalPaid,
      method: 'Transferencia',
      reference: 'Abono inicial en creación',
      observations: 'Abono inicial registrado',
      createdAt: now,
      createdBy: userName
    };

    const localPayments = deduplicatePayments(getLocalPayments());
    saveLocalPayments([initialPayment, ...localPayments]);
  }

  // 2. Log activity
  await logActivity('Proyecto creado', `Se creó el proyecto: ${input.name}`, projectId, input.name, userName);

  // 3. Dispatch instant local events across all active listeners and company tenants
  window.dispatchEvent(new CustomEvent('nova_projects_updated', { detail: { companyId: activeCompanyId, projectId } }));
  window.dispatchEvent(new CustomEvent('nova_invoices_updated', { detail: { companyId: activeCompanyId, invoiceId: newInvoice.id } }));
  if (initialPayment) {
    window.dispatchEvent(new CustomEvent('nova_payments_updated', { detail: { companyId: activeCompanyId, paymentId: initialPayment.id } }));
  }

  // 4. Sync sanitized payload to Firestore for real-time cloud persistence
  try {
    await setDoc(doc(db, COLLECTION_NAME, projectId), cleanFirestoreData(newProject));
    await setDoc(doc(db, 'invoices', newInvoice.id), cleanFirestoreData(newInvoice));
    if (initialPayment) {
      await setDoc(doc(db, 'payments', initialPayment.id), cleanFirestoreData(initialPayment));
    }
  } catch (error) {
    console.warn('Firestore sync postponed:', error);
  }

  return projectId;
}

export async function updateProject(
  id: string, 
  data: Partial<Project>, 
  userName: string = 'Administrador'
): Promise<void> {
  const localProjects = getLocalProjects();
  const current = localProjects.find(p => p.id === id);

  const invoiceValue = data.invoiceValue !== undefined ? Number(data.invoiceValue) : (current?.invoiceValue || 0);
  const totalCosts = data.totalCosts !== undefined ? Number(data.totalCosts) : (current?.totalCosts || 0);
  const totalPaid = data.totalPaid !== undefined ? Number(data.totalPaid) : (current?.totalPaid || 0);

  const profit = calculateProfit(invoiceValue, totalCosts);
  const profitMargin = calculateProfitMargin(profit, invoiceValue);
  const balance = calculateBalance(invoiceValue, totalPaid);

  const updatedProjects = localProjects.map(p => {
    if (p.id === id) {
      return {
        ...p,
        ...data,
        invoiceValue,
        totalCosts,
        totalPaid,
        profit,
        profitMargin,
        balance,
        updatedAt: new Date().toISOString()
      };
    }
    return p;
  });
  saveLocalProjects(updatedProjects);

  window.dispatchEvent(new CustomEvent('nova_projects_updated', { detail: { projectId: id } }));

  await logActivity(
    'Proyecto actualizado', 
    `Se modificaron los datos del proyecto ${data.name || current?.name || id}`, 
    id, 
    data.name || current?.name, 
    userName
  );

  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), cleanFirestoreData({
      ...data,
      invoiceValue,
      totalCosts,
      totalPaid,
      profit,
      profitMargin,
      balance,
      updatedAt: new Date().toISOString()
    }));
  } catch (error) {
    console.warn('Firestore update deferred:', error);
  }
}

export async function updateProjectStatus(
  id: string, 
  newStatus: ProjectStatus, 
  currentStatus: ProjectStatus,
  projectName?: string,
  userName: string = 'Administrador'
): Promise<void> {
  const localProjects = getLocalProjects();
  saveLocalProjects(
    localProjects.map(p => p.id === id ? { ...p, status: newStatus, updatedAt: new Date().toISOString() } : p)
  );

  window.dispatchEvent(new CustomEvent('nova_projects_updated', { detail: { projectId: id } }));

  const isTerminal = newStatus === 'TERMINADO' || newStatus === 'ENTREGADO';
  const actionLabel = isTerminal ? 'Proyecto terminado' : `Estado cambiado de ${currentStatus} a ${newStatus}`;

  await logActivity(
    actionLabel, 
    `El estado del proyecto cambió a ${newStatus}`, 
    id, 
    projectName, 
    userName
  );

  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      status: newStatus,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.warn('Firestore status update deferred:', error);
  }
}

export async function deleteProject(
  id: string, 
  projectName?: string, 
  userName: string = 'Administrador'
): Promise<void> {
  const localProjects = getLocalProjects();
  saveLocalProjects(localProjects.filter(p => p.id !== id));

  window.dispatchEvent(new CustomEvent('nova_projects_updated', { detail: { projectId: id } }));

  await logActivity('Proyecto eliminado', `Se eliminó el proyecto: ${projectName || id}`, id, projectName, userName);

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.warn('Firestore delete deferred:', error);
  }
}

export async function recalculateProject(projectId: string): Promise<void> {
  const localProjects = getLocalProjects();
  const localPayments = deduplicatePayments(getLocalPayments()).filter(p => p.projectId === projectId);
  const localExpenses = getLocalExpenses().filter(e => e.projectId === projectId);

  const totalPaid = localPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const totalCosts = localExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

  let targetProject = localProjects.find(p => p.id === projectId);
  if (!targetProject) {
    targetProject = (await getProjectById(projectId)) || undefined;
  }
  if (!targetProject) return;

  const invoiceValue = Number(targetProject.invoiceValue) || 0;
  const profit = calculateProfit(invoiceValue, totalCosts);
  const profitMargin = calculateProfitMargin(profit, invoiceValue);
  const balance = calculateBalance(invoiceValue, totalPaid);
  const now = new Date().toISOString();

  const updatedFields = {
    totalPaid,
    totalCosts,
    profit,
    profitMargin,
    balance,
    updatedAt: now
  };

  const existsLocally = localProjects.some(p => p.id === projectId);
  const updatedProjects = existsLocally
    ? localProjects.map(p => (p.id === projectId ? { ...p, ...updatedFields } : p))
    : [{ ...targetProject, ...updatedFields }, ...localProjects];

  saveLocalProjects(updatedProjects);
  window.dispatchEvent(new CustomEvent('nova_projects_updated', { detail: { projectId } }));

  try {
    await updateDoc(doc(db, COLLECTION_NAME, projectId), cleanFirestoreData(updatedFields));
  } catch (error) {
    console.warn('Firestore recalculateProject sync deferred:', error);
  }
}
