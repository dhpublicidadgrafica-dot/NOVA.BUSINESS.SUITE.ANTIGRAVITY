import { 
  collection, 
  addDoc, 
  getDocs,
  query, 
  orderBy, 
  limit, 
  where,
  onSnapshot 
} from 'firebase/firestore';
import { db, auth, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { ActivityLog } from '@/src/types';
import { getLocalLogs, saveLocalLogs } from './localDataStore';

const COLLECTION_NAME = 'activityLogs';

export async function logActivity(
  action: string, 
  details?: string, 
  projectId?: string, 
  projectName?: string,
  user: string = 'Administrador',
  companyId?: string
): Promise<void> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const newLog: ActivityLog = {
    id: `log-${Date.now()}`,
    companyId: activeCompanyId,
    action,
    details: details || '',
    projectId: projectId || '',
    projectName: projectName || '',
    user,
    createdAt: new Date().toISOString()
  };

  const local = getLocalLogs();
  saveLocalLogs([newLog, ...local.slice(0, 49)]);

  try {
    await addDoc(collection(db, COLLECTION_NAME), {
      companyId: activeCompanyId,
      action,
      details: details || '',
      projectId: projectId || '',
      projectName: projectName || '',
      user,
      createdAt: newLog.createdAt
    });
  } catch (error) {
    console.warn('Firestore logActivity error:', error);
  }
}

export function subscribeToActivityLogs(
  callback: (logs: ActivityLog[]) => void,
  maxLogs: number = 25,
  companyId?: string
): () => void {
  const getActiveCompanyId = () => companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';

  const emitLocal = () => {
    const active = getActiveCompanyId();
    const local = getLocalLogs().filter(l => l.companyId === active || (!l.companyId && active === 'comp-dh-publicidad'));
    callback(local.slice(0, maxLogs));
  };

  emitLocal();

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
          const logs = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as ActivityLog[];
          logs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          saveLocalLogs(logs.slice(0, 100));
          callback(logs.slice(0, maxLogs));
        },
        (error) => {
          console.warn('Realtime activityLogs sync fallback:', error);
        }
      );
    });
  };

  attachCloud();

  const onCompanySwitch = () => {
    emitLocal();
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

export async function getProjectActivityLogs(projectId: string, companyId?: string): Promise<ActivityLog[]> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  try {
    if (auth.currentUser) {
      const q = query(collection(db, COLLECTION_NAME), where('companyId', '==', activeCompanyId));
      const snap = await getDocs(q);
      const logs = snap.docs
        .map(d => ({ id: d.id, ...d.data() }) as ActivityLog)
        .filter(l => l.projectId === projectId);
      logs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return logs.slice(0, 50);
    }
  } catch {}
  const local = getLocalLogs();
  return local.filter(l => l.projectId === projectId || !l.projectId).slice(0, 50);
}
