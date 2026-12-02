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
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const local = getLocalLogs().filter(l => l.companyId === activeCompanyId || (!l.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(local.slice(0, maxLogs));

  const unsubscribeSnapshot = subscribeWhenAuthenticated(() => {
    const colRef = collection(db, COLLECTION_NAME);
    return onSnapshot(
      colRef,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const logs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as ActivityLog[];
        logs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        saveLocalLogs(logs.slice(0, 100));
        const filtered = logs.filter(l => 
          l.companyId === activeCompanyId || 
          (!l.companyId && activeCompanyId === 'comp-dh-publicidad')
        );
        callback(filtered.slice(0, maxLogs));
      },
      (error) => {
        console.warn('Realtime activityLogs sync fallback:', error);
      }
    );
  });

  return () => {
    unsubscribeSnapshot();
  };
}

export async function getProjectActivityLogs(projectId: string): Promise<ActivityLog[]> {
  try {
    if (auth.currentUser) {
      const q = query(collection(db, COLLECTION_NAME), where('projectId', '==', projectId));
      const snap = await getDocs(q);
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as ActivityLog[];
      logs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      return logs.slice(0, 50);
    }
  } catch {}
  const local = getLocalLogs();
  return local.filter(l => l.projectId === projectId || !l.projectId).slice(0, 50);
}
