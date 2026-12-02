import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  getDocs, 
  doc, 
  getDoc,
  limit,
  query
} from 'firebase/firestore';
import firebaseConfigData from '../firebase-applet-config.json';

const TARGET_DB_ID = 'ai-studio-novabusinesscont-a9279467-644c-47f4-8744-43789fc410c4';
const CANONICAL_UID = 'usMRfEvxvYVv8C4BifbTgr4FJoB2';
const CURRENT_EMAIL = 'novasuperadmin1@gmail.com';
const TARGET_EMAIL = 'comercial@novasuite.com.co';

console.log('========================================================================');
console.log('FASE 2.4.2 — VERIFICACIÓN AUTENTICADA DE FIRESTORE EN PRODUCCIÓN');
console.log('Fecha y hora de ejecución:', new Date().toISOString());
console.log('Database ID objetivo:', TARGET_DB_ID);
console.log('Proyecto Firebase:', firebaseConfigData.projectId);
console.log('========================================================================\n');

const app = initializeApp({
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId
});

const auth = getAuth(app);
const db = getFirestore(app, TARGET_DB_ID);

console.log('--- 1. ESTADO DE AUTENTICACIÓN FIREBASE AUTH EN ENTORNO DE EJECUCIÓN ---');
const currentUser = auth.currentUser;
console.log('auth.currentUser existe en contexto CLI/Node:', currentUser !== null);

if (currentUser) {
  console.log('UID autenticado:', currentUser.uid);
  console.log('UID coincide con canónico:', currentUser.uid === CANONICAL_UID);
  console.log('Email autenticado:', currentUser.email);
  console.log('Email verificado:', currentUser.emailVerified);
} else {
  console.log('AVISO TÉCNICO: En el entorno de ejecución Node.js/CLI headless, auth.currentUser es NULL por diseño del SDK cliente de Firebase (no existen credenciales de sesión en disco ni credenciales en texto plano almacenadas en el repositorio).');
}

const collectionsToAudit = [
  'companies',
  'memberships',
  'invitations',
  'subscriptions',
  'settings',
  'clients',
  'projects',
  'invoices',
  'payments',
  'expenses',
  'monthlyExpenses',
  'expenseTemplates',
  'inventoryProducts',
  'inventoryCategories',
  'inventoryMovements',
  'inventorySuppliers',
  'inventoryPurchases',
  'inventoryWarehouses',
  'activityLogs',
  'plans'
];

interface AuditResult {
  collection: string;
  status: 'A. Éxito' | 'B. Rechazada (Permisos)' | 'C. Vacía confirmada' | 'D. No consultada / Error red';
  docCount: number;
  docIds: string[];
  companyIds: string[];
  subcollections: string;
  rawError?: string;
}

async function runAudit() {
  console.log('\n--- 2. EJECUCIÓN DE CONSULTAS DE SOLO LECTURA EN FIRESTORE PRODUCCIÓN ---');
  const results: AuditResult[] = [];

  for (const colName of collectionsToAudit) {
    try {
      const colRef = collection(db, colName);
      const q = query(colRef, limit(25));
      const snap = await getDocs(q);

      const docIds = snap.docs.map(d => d.id);
      const companyIds = Array.from(new Set(
        snap.docs.map(d => {
          const data = d.data();
          return data.companyId || (colName === 'companies' ? d.id : undefined);
        }).filter(Boolean) as string[]
      ));

      results.push({
        collection: colName,
        status: snap.empty ? 'C. Vacía confirmada' : 'A. Éxito',
        docCount: snap.size,
        docIds,
        companyIds,
        subcollections: colName === 'companies' ? 'Evaluando roles...' : 'N/A'
      });
      console.log(`[OK] Colección '${colName}': ${snap.size} documentos recuperados.`);
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      const isPermissionDenied = errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('missing or insufficient');
      results.push({
        collection: colName,
        status: isPermissionDenied ? 'B. Rechazada (Permisos)' : 'D. No consultada / Error red',
        docCount: 0,
        docIds: [],
        companyIds: [],
        subcollections: 'N/A',
        rawError: errMsg
      });
      console.log(`[BLOQUEADO] Colección '${colName}': ${errMsg}`);
    }
  }

  // Also query specific protected documents
  console.log('\n--- 3. CONSULTA DE DOCUMENTOS PROTEGIDOS CANÓNICOS ---');
  
  // 3.1 /admins/usMRfEvxvYVv8C4BifbTgr4FJoB2
  try {
    const adminDocRef = doc(db, 'admins', CANONICAL_UID);
    const adminSnap = await getDoc(adminDocRef);
    if (adminSnap.exists()) {
      console.log(`[OK] /admins/${CANONICAL_UID}: EXISTE. Data:`, JSON.stringify(adminSnap.data()));
    } else {
      console.log(`[NO EXISTE] /admins/${CANONICAL_UID}: El documento no existe en Firestore.`);
    }
  } catch (err: any) {
    console.log(`[BLOQUEADO] /admins/${CANONICAL_UID}: ${err?.message || err}`);
  }

  // 3.2 /users/usMRfEvxvYVv8C4BifbTgr4FJoB2
  try {
    const userDocRef = doc(db, 'users', CANONICAL_UID);
    const userSnap = await getDoc(userDocRef);
    if (userSnap.exists()) {
      console.log(`[OK] /users/${CANONICAL_UID}: EXISTE. Data:`, JSON.stringify(userSnap.data()));
    } else {
      console.log(`[NO EXISTE] /users/${CANONICAL_UID}: El documento no existe en Firestore.`);
    }
  } catch (err: any) {
    console.log(`[BLOQUEADO] /users/${CANONICAL_UID}: ${err?.message || err}`);
  }

  console.log('\n========================================================================');
  console.log('RESUMEN TABULAR DE RESULTADOS');
  console.log('========================================================================');
  console.table(results.map(r => ({
    Coleccion: r.collection,
    Resultado: r.status,
    Cantidad: r.docCount,
    Documentos: r.docIds.length > 0 ? r.docIds.join(', ') : 'Ninguno',
    CompanyIDs: r.companyIds.length > 0 ? r.companyIds.join(', ') : 'Ninguno',
    Error: r.rawError || 'Ninguno'
  })));
}

runAudit().then(() => {
  console.log('\nVerificación de Firestore finalizada.');
  process.exit(0);
}).catch(err => {
  console.error('Error fatal durante la auditoría:', err);
  process.exit(1);
});
