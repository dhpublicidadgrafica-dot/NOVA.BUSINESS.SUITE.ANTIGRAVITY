import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, setPersistence, browserLocalPersistence } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  doc,
  getDocFromServer,
  Firestore
} from 'firebase/firestore';
import firebaseConfigData from '@/firebase-applet-config.json';

// Support both environment variables (standard in Vercel/production) and config file fallback
const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : ({} as Record<string, string>);

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || firebaseConfigData.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigData.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseConfigData.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigData.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigData.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || firebaseConfigData.appId,
};

// Initialize Firebase app
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// CRITICAL: The app will break without specifying database ID if configured
const firestoreDbId =
  env.VITE_FIREBASE_DATABASE_ID ||
  (firebaseConfigData as { firestoreDatabaseId?: string }).firestoreDatabaseId;

function createFirestoreInstance(): Firestore {
  // Enable persistent IndexedDB cache (multi-tab) + auto long-polling for reliable
  // real-time sync across mobile cellular networks, tablets, and desktop browsers.
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firestoreDbId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          localCache: memoryLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firestoreDbId
      );
    } catch {
      return firestoreDbId ? getFirestore(app, firestoreDbId) : getFirestore(app);
    }
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);

// Keep user session persisted across reloads on mobile, tablet, and desktop
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {});
}

/**
 * Safely attaches a Firestore real-time listener only when Firebase Auth is signed in,
 * and automatically re-attaches on auth restoration (prevents cold-boot permission drops on mobile/tablet).
 */
export function subscribeWhenAuthenticated(attach: () => () => void): () => void {
  let unsubInner: (() => void) | null = null;
  let isDisposed = false;

  const detachInner = () => {
    if (unsubInner) {
      try {
        unsubInner();
      } catch {
        // ignore cleanup errors
      }
      unsubInner = null;
    }
  };

  const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
    detachInner();
    if (!isDisposed && fbUser) {
      try {
        unsubInner = attach();
      } catch (err) {
        console.warn('Firestore realtime listener attach failed:', err);
      }
    }
  });

  return () => {
    isDisposed = true;
    unsubAuth();
    detachInner();
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test connection on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore client is offline or network is unreachable.");
    }
    // Expected on fresh connection before doc exists or rules prevent access
    return false;
  }
}
