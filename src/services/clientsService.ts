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
import { Client } from '@/src/types';
import { cleanFirestoreData } from '@/src/utils/cleanData';
import { logActivity } from './activityService';
import { getLocalClients, saveLocalClients } from './localDataStore';

const COLLECTION_NAME = 'clients';

export function subscribeToClients(callback: (clients: Client[]) => void, companyId?: string): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  const refreshFromLocal = () => {
    const active = getActiveCompanyId();
    const list = getLocalClients().filter(c => 
      c.companyId === active || (!c.companyId && active === 'comp-dh-publicidad')
    );
    list.sort((a, b) => a.name.localeCompare(b.name));
    callback(list);
  };

  // 1. Immediately provide local data filtered by active company
  refreshFromLocal();

  // 2. Listen to local event dispatches and re-attach cloud query on company switch
  const onLocalUpdate = () => refreshFromLocal();
  window.addEventListener('nova_clients_updated', onLocalUpdate);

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
          const firestoreClients = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Client[];

          firestoreClients.sort((a, b) => a.name.localeCompare(b.name));
          // Strictly cache ONLY the active company's records in localStorage
          saveLocalClients(firestoreClients);
          callback(firestoreClients);
        },
        (error) => {
          console.warn('Realtime clients sync fallback:', error);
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
    window.removeEventListener('nova_clients_updated', onLocalUpdate);
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

export async function getClients(companyId?: string): Promise<Client[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Client[];
    list.sort((a, b) => a.name.localeCompare(b.name));
    saveLocalClients(list);
    return list;
  } catch {}
  return getLocalClients().filter(c => c.companyId === activeCompanyId || (!c.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function getClientById(id: string): Promise<Client | null> {
  try {
    if (auth.currentUser) {
      const snap = await getDoc(doc(db, COLLECTION_NAME, id));
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as Client;
      }
    }
  } catch {}
  const localList = getLocalClients();
  return localList.find(c => c.id === id) || null;
}

export async function createClient(
  data: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>, 
  userName?: string,
  companyId?: string
): Promise<string> {
  const activeCompanyId = companyId || data.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const clientId = `cli-${Date.now()}`;
  const now = new Date().toISOString();
  const newClient: Client = {
    ...data,
    id: clientId,
    companyId: activeCompanyId,
    createdAt: now,
    updatedAt: now
  };

  const local = getLocalClients();
  saveLocalClients([newClient, ...local]);

  window.dispatchEvent(new CustomEvent('nova_clients_updated', { detail: { companyId: activeCompanyId, clientId } }));

  await logActivity('Cliente creado', `Se registró al cliente: ${data.name}`, undefined, undefined, userName);

  try {
    await setDoc(doc(db, COLLECTION_NAME, clientId), cleanFirestoreData(newClient));
  } catch (error) {
    console.warn('Firestore createClient postponed:', error);
  }

  return clientId;
}

export async function updateClient(id: string, data: Partial<Client>, userName?: string): Promise<void> {
  const local = getLocalClients();
  saveLocalClients(
    local.map(c => c.id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c)
  );

  window.dispatchEvent(new CustomEvent('nova_clients_updated', { detail: { clientId: id } }));

  await logActivity('Cliente actualizado', `Se modificó la información del cliente ${data.name || id}`, undefined, undefined, userName);

  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), cleanFirestoreData({ ...data, updatedAt: new Date().toISOString() }));
  } catch (error) {
    console.warn('Firestore updateClient deferred:', error);
  }
}

export async function deleteClient(id: string, clientName?: string, userName?: string): Promise<void> {
  const local = getLocalClients();
  saveLocalClients(local.filter(c => c.id !== id));

  window.dispatchEvent(new CustomEvent('nova_clients_updated', { detail: { clientId: id } }));

  await logActivity('Cliente eliminado', `Se eliminó el cliente: ${clientName || id}`, undefined, undefined, userName);

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    console.warn('Firestore deleteClient deferred:', error);
  }
}
