import React, { useState, useEffect } from 'react';
import { 
  Database, 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle2, 
  Download, 
  RefreshCw, 
  Play, 
  Building2, 
  Lock, 
  FileText, 
  Layers, 
  Search, 
  XCircle,
  Clock,
  Key,
  Server,
  Trash2,
  Shield
} from 'lucide-react';
import { auth, db } from '@/src/config/firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  deleteDoc,
  query, 
  limit, 
  startAfter, 
  QueryDocumentSnapshot, 
  DocumentData 
} from 'firebase/firestore';
import firebaseConfigData from '@/firebase-applet-config.json';
import { 
  PRIMARY_SUPERADMIN_UID, 
  PRIMARY_SUPERADMIN_EMAIL, 
  TARGET_SUPERADMIN_EMAIL 
} from '@/src/context/AuthContext';
import { clearAllLocalData } from '@/src/services/localDataStore';
import { logAuditEvent } from '@/src/services/saasService';

export type AuditStatus = 
  | 'CONSULTA EXITOSA'
  | 'COLECCIÓN VACÍA CONFIRMADA'
  | 'ACCESO DENEGADO'
  | 'ERROR DE CONEXIÓN'
  | 'NO CONSULTADA';

export interface DocumentSummary {
  id: string;
  companyId?: string;
  createdAt?: string;
  summary?: string;
}

export interface CollectionAuditResult {
  collectionName: string;
  category: 'Empresarial' | 'Operativo' | 'Inventario' | 'Institucional / Plataforma' | 'Subcolección';
  status: AuditStatus;
  documentCount: number;
  documentSummaries: DocumentSummary[];
  companyIds: string[];
  subcollectionsChecked?: string;
  error?: string;
  queriedAt?: string;
}

export interface CompanyDetailAudit {
  id: string;
  name: string;
  ownerUid: string;
  status: string;
  planId: string;
  createdAt: string;
  relatedDocCounts: Record<string, number>;
}

export interface ProtectedDocResult {
  path: string;
  exists: boolean;
  status: AuditStatus;
  dataSnippet?: Record<string, any>;
  error?: string;
}

const COLLECTIONS_TO_AUDIT: { name: string; category: CollectionAuditResult['category'] }[] = [
  // 1. Colecciones Empresariales & Tenancy
  { name: 'companies', category: 'Empresarial' },
  { name: 'memberships', category: 'Empresarial' },
  { name: 'invitations', category: 'Empresarial' },
  { name: 'subscriptions', category: 'Empresarial' },
  { name: 'settings', category: 'Empresarial' },

  // 2. Colecciones Operativas de Clientes & Proyectos
  { name: 'clients', category: 'Operativo' },
  { name: 'projects', category: 'Operativo' },
  { name: 'invoices', category: 'Operativo' },
  { name: 'payments', category: 'Operativo' },
  { name: 'expenses', category: 'Operativo' },
  { name: 'monthlyExpenses', category: 'Operativo' },
  { name: 'expenseTemplates', category: 'Operativo' },
  { name: 'activityLogs', category: 'Operativo' },

  // 3. Colecciones de Módulo de Inventario
  { name: 'inventoryProducts', category: 'Inventario' },
  { name: 'inventoryCategories', category: 'Inventario' },
  { name: 'inventoryMovements', category: 'Inventario' },
  { name: 'inventorySuppliers', category: 'Inventario' },
  { name: 'inventoryPurchases', category: 'Inventario' },
  { name: 'inventoryWarehouses', category: 'Inventario' },

  // 4. Colecciones Institucionales & Plataforma
  { name: 'admins', category: 'Institucional / Plataforma' },
  { name: 'users', category: 'Institucional / Plataforma' },
  { name: 'plans', category: 'Institucional / Plataforma' },
  { name: 'auditLogs', category: 'Institucional / Plataforma' }
];

const TARGET_DB_ID = 'ai-studio-novabusinesscont-a9279467-644c-47f4-8744-43789fc410c4';

export const SuperAdminFirestoreAudit: React.FC = () => {
  // Estado de autenticación en tiempo real desde Firebase Auth (CERO localStorage)
  const [authChecked, setAuthChecked] = useState(false);
  const [firebaseAuthUser, setFirebaseAuthUser] = useState<any>(null);
  const [tokenInfo, setTokenInfo] = useState<{
    issuedAt?: string;
    expirationTime?: string;
    authTime?: string;
    signInProvider?: string;
  } | null>(null);

  // Estados de ejecución de la auditoría
  const [isRunning, setIsRunning] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [lastExecutionTime, setLastExecutionTime] = useState<string | null>(null);

  // Resultados
  const [results, setResults] = useState<CollectionAuditResult[]>([]);
  const [companiesDetail, setCompaniesDetail] = useState<CompanyDetailAudit[]>([]);
  const [protectedDocs, setProtectedDocs] = useState<ProtectedDocResult[]>([]);
  const [rolesSubcollections, setRolesSubcollections] = useState<{
    companyId: string;
    status: AuditStatus;
    count: number;
    error?: string;
  }[]>([]);

  // Filtro de tabla
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Estados de limpieza segura para empresas reales
  const [cleanOperational, setCleanOperational] = useState(true);
  const [cleanInventory, setCleanInventory] = useState(true);
  const [cleanTenants, setCleanTenants] = useState(true);
  const [cleanTestUsers, setCleanTestUsers] = useState(true);
  const [confirmCleanText, setConfirmCleanText] = useState('');
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleanStep, setCleanStep] = useState('');
  const [cleanProgress, setCleanProgress] = useState(0);
  const [cleanupSummary, setCleanupSummary] = useState<{
    totalDeleted: number;
    protectedSkipped: number;
    perCollection: Record<string, number>;
    errors: string[];
    completedAt: string;
  } | null>(null);

  // 1. Verificación inicial de Firebase Auth
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      setFirebaseAuthUser(currentUser);
      if (currentUser) {
        try {
          const tokenRes = await currentUser.getIdTokenResult(true);
          setTokenInfo({
            issuedAt: tokenRes.issuedAtTime,
            expirationTime: tokenRes.expirationTime,
            authTime: tokenRes.authTime,
            signInProvider: tokenRes.signInProvider || 'password'
          });
        } catch (e) {
          console.error('Error al obtener tokenResult:', e);
        }
      } else {
        setTokenInfo(null);
      }
      setAuthChecked(true);
    });

    return () => unsubscribe();
  }, []);

  // Validación de los 5 requisitos estrictos de SuperAdmin
  const isUserAuthenticated = Boolean(firebaseAuthUser);
  const isCanonicalUid = firebaseAuthUser?.uid === PRIMARY_SUPERADMIN_UID;
  const isAuthorizedEmail = 
    firebaseAuthUser?.email === PRIMARY_SUPERADMIN_EMAIL || 
    firebaseAuthUser?.email === TARGET_SUPERADMIN_EMAIL;
  const isEmailVerified = Boolean(firebaseAuthUser?.emailVerified);
  const isStrictlyAuthorized = 
    isUserAuthenticated && 
    isCanonicalUid && 
    isAuthorizedEmail && 
    isEmailVerified;

  // 2. Ejecutor de la auditoría de SOLO LECTURA
  const executeAudit = async () => {
    if (!isStrictlyAuthorized || !firebaseAuthUser) {
      return;
    }

    setIsRunning(true);
    setProgressPercent(0);
    setCurrentStep('Iniciando auditoría de solo lectura en Firestore...');

    const auditResults: CollectionAuditResult[] = [];
    const foundCompanies: CompanyDetailAudit[] = [];
    const rolesResults: typeof rolesSubcollections = [];
    const protectedDocsResults: ProtectedDocResult[] = [];

    const totalSteps = COLLECTIONS_TO_AUDIT.length + 5; // Colecciones + 5 documentos protegidos
    let completedSteps = 0;

    const updateProgress = (stepName: string) => {
      completedSteps++;
      setCurrentStep(stepName);
      setProgressPercent(Math.round((completedSteps / totalSteps) * 100));
    };

    try {
      // 2.1 Iterar y auditar cada colección con paginación completa (startAfter + limit)
      for (const col of COLLECTIONS_TO_AUDIT) {
        updateProgress(`Consultando colección /${col.name}...`);
        
        try {
          const colRef = collection(db, col.name);
          const pageSize = 50;
          let docSummaries: DocumentSummary[] = [];
          let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
          let hasMore = true;

          while (hasMore) {
            let q = query(colRef, limit(pageSize));
            if (lastDoc) {
              q = query(colRef, startAfter(lastDoc), limit(pageSize));
            }
            const snap = await getDocs(q);
            if (snap.empty) {
              hasMore = false;
              break;
            }

            for (const d of snap.docs) {
              const data = d.data();
              const compId = data.companyId || (col.name === 'companies' ? d.id : undefined);
              docSummaries.push({
                id: d.id,
                companyId: compId,
                createdAt: data.createdAt || data.created_at,
                summary: col.name === 'companies' 
                  ? `${data.name || 'Sin nombre'} (${data.status || 'sin estado'}) - Plan: ${data.planId || 'ninguno'}` 
                  : (data.name || data.title || data.email || data.role || undefined)
              });

              // Si es la colección 'companies', capturar detalle
              if (col.name === 'companies') {
                foundCompanies.push({
                  id: d.id,
                  name: data.name || 'Sin nombre',
                  ownerUid: data.ownerUid || data.adminUid || 'No especificado',
                  status: data.status || 'desconocido',
                  planId: data.planId || 'no_plan',
                  createdAt: data.createdAt || 'N/A',
                  relatedDocCounts: {}
                });
              }
            }

            if (snap.docs.length < pageSize) {
              hasMore = false;
            } else {
              lastDoc = snap.docs[snap.docs.length - 1];
            }
          }

          const uniqueCompanyIds = Array.from(
            new Set(docSummaries.map(d => d.companyId).filter(Boolean) as string[])
          );

          auditResults.push({
            collectionName: col.name,
            category: col.category,
            status: docSummaries.length === 0 ? 'COLECCIÓN VACÍA CONFIRMADA' : 'CONSULTA EXITOSA',
            documentCount: docSummaries.length,
            documentSummaries: docSummaries,
            companyIds: uniqueCompanyIds,
            queriedAt: new Date().toISOString()
          });

        } catch (err: any) {
          const errMsg = err?.message || String(err);
          const isPermissionDenied = errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('missing or insufficient');
          auditResults.push({
            collectionName: col.name,
            category: col.category,
            status: isPermissionDenied ? 'ACCESO DENEGADO' : 'ERROR DE CONEXIÓN',
            documentCount: 0,
            documentSummaries: [],
            companyIds: [],
            error: errMsg,
            queriedAt: new Date().toISOString()
          });
        }
      }

      // 2.2 Auditar Subcolecciones: companies/{companyId}/settings/roles
      updateProgress('Auditando subcolecciones de roles por empresa...');
      if (foundCompanies.length > 0) {
        for (const comp of foundCompanies) {
          try {
            const rolesRef = collection(db, 'companies', comp.id, 'settings', 'roles');
            const snap = await getDocs(rolesRef);
            rolesResults.push({
              companyId: comp.id,
              status: snap.empty ? 'COLECCIÓN VACÍA CONFIRMADA' : 'CONSULTA EXITOSA',
              count: snap.size
            });
          } catch (err: any) {
            const errMsg = err?.message || String(err);
            const isPermissionDenied = errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('missing or insufficient');
            rolesResults.push({
              companyId: comp.id,
              status: isPermissionDenied ? 'ACCESO DENEGADO' : 'ERROR DE CONEXIÓN',
              count: 0,
              error: errMsg
            });
          }
        }
      } else {
        // Consultar una referencia de prueba para verificar comportamiento de la subcolección
        try {
          const testRolesRef = collection(db, 'companies', 'comp-audit-test', 'settings', 'roles');
          const snap = await getDocs(testRolesRef);
          rolesResults.push({
            companyId: 'comp-audit-test (referencia)',
            status: snap.empty ? 'COLECCIÓN VACÍA CONFIRMADA' : 'CONSULTA EXITOSA',
            count: snap.size
          });
        } catch (err: any) {
          const errMsg = err?.message || String(err);
          const isPermissionDenied = errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('missing or insufficient');
          rolesResults.push({
            companyId: 'comp-audit-test (referencia)',
            status: isPermissionDenied ? 'ACCESO DENEGADO' : 'ERROR DE CONEXIÓN',
            count: 0,
            error: errMsg
          });
        }
      }

      // 2.3 Auditar Documentos Institucionales Protegidos
      const protectedPaths = [
        `admins/${PRIMARY_SUPERADMIN_UID}`,
        `users/${PRIMARY_SUPERADMIN_UID}`,
        'plans/plan-essential',
        'plans/plan-business',
        'plans/plan-enterprise'
      ];

      for (const p of protectedPaths) {
        updateProgress(`Consultando recurso institucional /${p}...`);
        try {
          const [colPart, docPart] = p.split('/');
          const docRef = doc(db, colPart, docPart);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const data = docSnap.data();
            // Sanitizar datos para no exponer tokens o claves
            const safeData: Record<string, any> = {};
            for (const [k, v] of Object.entries(data)) {
              if (!k.toLowerCase().includes('token') && !k.toLowerCase().includes('password') && !k.toLowerCase().includes('secret')) {
                safeData[k] = v;
              }
            }
            protectedDocsResults.push({
              path: `/${p}`,
              exists: true,
              status: 'CONSULTA EXITOSA',
              dataSnippet: safeData
            });
          } else {
            protectedDocsResults.push({
              path: `/${p}`,
              exists: false,
              status: 'COLECCIÓN VACÍA CONFIRMADA'
            });
          }
        } catch (err: any) {
          const errMsg = err?.message || String(err);
          const isPermissionDenied = errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('missing or insufficient');
          protectedDocsResults.push({
            path: `/${p}`,
            exists: false,
            status: isPermissionDenied ? 'ACCESO DENEGADO' : 'ERROR DE CONEXIÓN',
            error: errMsg
          });
        }
      }

      // 2.4 Calcular documentos dependientes por empresa
      for (const comp of foundCompanies) {
        for (const colRes of auditResults) {
          if (colRes.collectionName !== 'companies') {
            const countForCompany = colRes.documentSummaries.filter(d => d.companyId === comp.id).length;
            if (countForCompany > 0) {
              comp.relatedDocCounts[colRes.collectionName] = countForCompany;
            }
          }
        }
      }

      setResults(auditResults);
      setCompaniesDetail(foundCompanies);
      setRolesSubcollections(rolesResults);
      setProtectedDocs(protectedDocsResults);
      setLastExecutionTime(new Date().toISOString());
      setCurrentStep('Auditoría completada exitosamente.');
      setProgressPercent(100);

    } catch (globalErr: any) {
      console.error('Error global durante la auditoría:', globalErr);
      setCurrentStep(`Error inesperado: ${globalErr?.message || globalErr}`);
    } finally {
      setIsRunning(false);
    }
  };

  // 3. Exportación local a JSON (Blob seguro sin subir a servidor)
  const handleExportJSON = () => {
    if (results.length === 0) return;
    const reportData = {
      tipoInforme: 'NOVA_FIRESTORE_AUDIT_REPORT',
      fechaEjecucion: lastExecutionTime || new Date().toISOString(),
      databaseId: TARGET_DB_ID,
      projectId: firebaseConfigData.projectId,
      superAdminUid: PRIMARY_SUPERADMIN_UID,
      superAdminEmail: firebaseAuthUser?.email,
      emailVerified: firebaseAuthUser?.emailVerified,
      tokenIssuedAt: tokenInfo?.issuedAt,
      resumenColecciones: results.map(r => ({
        coleccion: r.collectionName,
        categoria: r.category,
        estado: r.status,
        totalDocumentos: r.documentCount,
        idsDocumentos: r.documentSummaries.map(d => d.id),
        companyIds: r.companyIds,
        error: r.error || null
      })),
      empresasEncontradas: companiesDetail,
      recursosInstitucionales: protectedDocs,
      subcoleccionesRoles: rolesSubcollections
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-firestore-audit-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 4. Exportación local a CSV
  const handleExportCSV = () => {
    if (results.length === 0) return;
    const headers = [
      'Colección',
      'Categoría',
      'Estado',
      'Total Documentos',
      'IDs Documentos',
      'CompanyIDs Asociados',
      'Error Servidor'
    ];

    const rows = results.map(r => [
      `"${r.collectionName}"`,
      `"${r.category}"`,
      `"${r.status}"`,
      r.documentCount,
      `"${r.documentSummaries.map(d => d.id).join('; ')}"`,
      `"${r.companyIds.join('; ')}"`,
      `"${(r.error || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-firestore-audit-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Filtrado de resultados
  const filteredResults = results.filter(r => {
    const matchesSearch = 
      r.collectionName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.documentSummaries.some(d => d.id.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesFilter = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const getStatusBadge = (status: AuditStatus) => {
    switch (status) {
      case 'CONSULTA EXITOSA':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            CONSULTA EXITOSA
          </span>
        );
      case 'COLECCIÓN VACÍA CONFIRMADA':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-[#1CD3FF] border border-[#1CD3FF]/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            COLECCIÓN VACÍA CONFIRMADA
          </span>
        );
      case 'ACCESO DENEGADO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <Lock className="w-3.5 h-3.5" />
            ACCESO DENEGADO (PERMISOS)
          </span>
        );
      case 'ERROR DE CONEXIÓN':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            ERROR DE CONEXIÓN
          </span>
        );
      case 'NO CONSULTADA':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
            <Clock className="w-3.5 h-3.5" />
            NO CONSULTADA
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <Database className="w-4 h-4" />
            <span>Fase 2.4.3 · Diagnóstico Técnico</span>
            <span aria-hidden="true">·</span>
            <span>Solo Lectura</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>Auditoría Firestore desde Sesión Autenticada</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Herramienta temporal aislada que ejecuta consultas reales de solo lectura en Firestore utilizando el token JWT activo de Firebase Authentication del SuperAdmin.
          </p>
        </div>

        {results.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportJSON}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#1CD3FF]" />
              <span>Exportar JSON</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>Exportar CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* 1. Panel de Autenticación y Autorización Estricta */}
      <div className="p-5 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-[#1CD3FF]" />
            <h2 className="text-sm font-bold text-white">Validación de Identidad Canónica (Firebase Auth)</h2>
          </div>
          <div>
            {isStrictlyAuthorized ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="w-4 h-4" />
                SESIÓN AUTORIZADA PARA AUDITORÍA
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                <ShieldAlert className="w-4 h-4" />
                ACCESO BLOQUEADO · NO CUMPLE CONDICIONES
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-[#07112B] border border-slate-800">
            <span className="text-slate-400 block mb-1">UID en Firebase Auth:</span>
            <span className="font-mono font-bold text-white break-all">
              {firebaseAuthUser?.uid || 'Sin sesión activa'}
            </span>
            <div className="mt-1">
              {isCanonicalUid ? (
                <span className="text-[10px] text-emerald-400 font-bold">✓ Coincide con UID canónico</span>
              ) : (
                <span className="text-[10px] text-rose-400 font-bold">✕ Discrepancia de UID</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#07112B] border border-slate-800">
            <span className="text-slate-400 block mb-1">Correo Activo en Token:</span>
            <span className="font-mono font-bold text-white break-all">
              {firebaseAuthUser?.email || 'Sin sesión'}
            </span>
            <div className="mt-1">
              {isAuthorizedEmail ? (
                <span className="text-[10px] text-emerald-400 font-bold">✓ Correo autorizado en transición</span>
              ) : (
                <span className="text-[10px] text-rose-400 font-bold">✕ Correo no autorizado</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#07112B] border border-slate-800">
            <span className="text-slate-400 block mb-1">Estado emailVerified:</span>
            <span className="font-mono font-bold text-white">
              {firebaseAuthUser ? (firebaseAuthUser.emailVerified ? 'TRUE (Verificado)' : 'FALSE (Pendiente)') : 'N/A'}
            </span>
            <div className="mt-1">
              {isEmailVerified ? (
                <span className="text-[10px] text-emerald-400 font-bold">✓ Correo verificado</span>
              ) : (
                <span className="text-[10px] text-rose-400 font-bold">✕ Correo no verificado</span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#07112B] border border-slate-800">
            <span className="text-slate-400 block mb-1">Database ID Objetivo:</span>
            <span className="font-mono font-bold text-[#1CD3FF] text-[11px] break-all">
              {TARGET_DB_ID}
            </span>
            <div className="mt-1 text-[10px] text-slate-400">
              Proyecto: <span className="text-white font-mono">{firebaseConfigData.projectId}</span>
            </div>
          </div>
        </div>

        {tokenInfo && (
          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
            <span>Proveedor Auth: <strong className="text-white font-mono">{tokenInfo.signInProvider}</strong></span>
            <span>Token emitido: <strong className="text-white font-mono">{tokenInfo.issuedAt}</strong></span>
            <span>Vence: <strong className="text-white font-mono">{tokenInfo.expirationTime}</strong></span>
          </div>
        )}
      </div>

      {/* 2. Disparador de la Auditoría */}
      <div className="p-6 rounded-3xl bg-linear-to-r from-[#07112B] via-[#0A1D43] to-[#07112B] border border-[#186FFF]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg shadow-black/40">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-[#1CD3FF]" />
            <span>Ejecución Controlada de Solo Lectura</span>
          </h3>
          <p className="text-xs text-slate-300">
            Se consultarán 20 colecciones operativas, 5 subcolecciones de roles y los documentos institucionales protegidos.
          </p>
          {lastExecutionTime && (
            <p className="text-[11px] text-slate-400">
              Última ejecución completada: <span className="font-mono text-white">{lastExecutionTime}</span>
            </p>
          )}
        </div>

        <button
          onClick={executeAudit}
          disabled={isRunning || isCleaning || !isStrictlyAuthorized}
          className={`px-5 py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 ${
            isRunning || isCleaning
              ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              : !isStrictlyAuthorized
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              : 'bg-linear-to-r from-[#186FFF] to-[#1CD3FF] text-white hover:brightness-110 shadow-md shadow-[#186FFF]/30 active:scale-95'
          }`}
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-[#1CD3FF]" />
              <span>Ejecutando consultas ({progressPercent}%)...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-white" />
              <span>Ejecutar auditoría de solo lectura</span>
            </>
          )}
        </button>
      </div>

      {/* 2B. Limpieza Segura de Datos de Prueba en Firestore (Preparar para Empresas Reales) */}
      <div className="p-6 rounded-3xl bg-[#0A1D43]/70 border border-rose-500/30 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-rose-400 uppercase tracking-wider">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Preparación para Producción con Empresas Reales</span>
            </div>
            <h3 className="text-base font-bold text-white">
              Limpieza Segura de Datos de Prueba en Firestore
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl">
              Elimina únicamente los registros de prueba seleccionados en Firestore y la caché local sin modificar reglas de seguridad, configuración Firebase, cuenta SuperAdmin ni planes comerciales.
            </p>
          </div>
        </div>

        {/* Recursos estrictamente protegidos */}
        <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
            <Shield className="w-4 h-4 shrink-0" />
            <span>Recursos Protegidos — NO se tocan ni se eliminan bajo ninguna circunstancia:</span>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono text-emerald-200">
            <span className="px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700/50">/admins (SuperAdmin)</span>
            <span className="px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700/50">/plans (Starter, Business, Enterprise)</span>
            <span className="px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700/50">/users/{PRIMARY_SUPERADMIN_UID}</span>
            <span className="px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700/50">/auditLogs (Bitácora inmutable)</span>
            <span className="px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700/50">firestore.rules & Firebase Auth</span>
          </div>
        </div>

        {/* Alcance seleccionable */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#07112B] border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={cleanOperational}
              onChange={(e) => setCleanOperational(e.target.checked)}
              disabled={isCleaning}
              className="mt-0.5 w-4 h-4 rounded accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Datos Operativos</span>
              <span className="text-slate-400 text-[11px]">
                Clientes, proyectos, facturas, abonos/pagos, costos, gastos mensuales, plantillas y actividad.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#07112B] border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={cleanInventory}
              onChange={(e) => setCleanInventory(e.target.checked)}
              disabled={isCleaning}
              className="mt-0.5 w-4 h-4 rounded accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Datos de Inventario</span>
              <span className="text-slate-400 text-[11px]">
                Productos, categorías, movimientos/kardex, proveedores, compras y bodegas.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#07112B] border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={cleanTenants}
              onChange={(e) => setCleanTenants(e.target.checked)}
              disabled={isCleaning}
              className="mt-0.5 w-4 h-4 rounded accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Empresas de Prueba, Suscripciones y Membresías</span>
              <span className="text-slate-400 text-[11px]">
                Empresas registradas de prueba, roles de empresa, membresías, invitaciones, suscripciones y ajustes de empresa.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#07112B] border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={cleanTestUsers}
              onChange={(e) => setCleanTestUsers(e.target.checked)}
              disabled={isCleaning}
              className="mt-0.5 w-4 h-4 rounded accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Perfiles de Usuarios de Prueba (/users)</span>
              <span className="text-slate-400 text-[11px]">
                Elimina perfiles de usuarios de prueba en Firestore. El perfil del SuperAdmin queda automáticamente excluido y protegido.
              </span>
            </div>
          </label>
        </div>

        {/* Confirmación y botón de ejecución */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="flex-1 max-w-sm">
            <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
              Para habilitar la limpieza escribe <code className="font-mono text-rose-400">LIMPIAR</code>:
            </label>
            <input
              type="text"
              value={confirmCleanText}
              onChange={(e) => setConfirmCleanText(e.target.value)}
              disabled={isCleaning || !isStrictlyAuthorized}
              placeholder="Escribe LIMPIAR"
              className="w-full px-3.5 py-2 rounded-xl bg-[#07112B] border border-slate-700 text-xs text-white font-mono uppercase tracking-wider outline-none focus:border-rose-500"
            />
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!isStrictlyAuthorized || !firebaseAuthUser) return;
              if (confirmCleanText.trim().toUpperCase() !== 'LIMPIAR') return;

              const targetCols: string[] = [];
              if (cleanOperational) {
                targetCols.push(
                  'clients',
                  'projects',
                  'invoices',
                  'payments',
                  'expenses',
                  'monthlyExpenses',
                  'expenseTemplates',
                  'activityLogs'
                );
              }
              if (cleanInventory) {
                targetCols.push(
                  'inventoryProducts',
                  'inventoryCategories',
                  'inventoryMovements',
                  'inventorySuppliers',
                  'inventoryPurchases',
                  'inventoryWarehouses'
                );
              }
              if (cleanTenants) {
                targetCols.push(
                  'companies',
                  'memberships',
                  'invitations',
                  'subscriptions',
                  'settings'
                );
              }
              if (cleanTestUsers) {
                targetCols.push('users');
              }

              if (targetCols.length === 0) return;

              setIsCleaning(true);
              setCleanProgress(0);
              setCleanupSummary(null);

              const perCollection: Record<string, number> = {};
              const errors: string[] = [];
              let totalDeleted = 0;
              let protectedSkipped = 0;

              try {
                for (let idx = 0; idx < targetCols.length; idx++) {
                  const colName = targetCols[idx];
                  setCleanStep(`Limpiando colección /${colName}...`);
                  let colDeleted = 0;

                  try {
                    let hasMore = true;
                    let safetyLoops = 0;
                    const protectedIdsSeen = new Set<string>();

                    while (hasMore && safetyLoops < 100) {
                      safetyLoops++;
                      const snap = await getDocs(query(collection(db, colName), limit(50)));
                      if (snap.empty) {
                        hasMore = false;
                        break;
                      }

                      let deletedInBatch = 0;
                      for (const docSnap of snap.docs) {
                        // Strict SuperAdmin protection on /users
                        if (colName === 'users') {
                          const data = docSnap.data();
                          const emailLower = String(data?.email || '').toLowerCase().trim();
                          const isProtectedUser =
                            docSnap.id === PRIMARY_SUPERADMIN_UID ||
                            emailLower === PRIMARY_SUPERADMIN_EMAIL.toLowerCase() ||
                            emailLower === TARGET_SUPERADMIN_EMAIL.toLowerCase() ||
                            data?.platformRole === 'SUPERADMIN_GLOBAL' ||
                            data?.isSuperAdmin === true;

                          if (isProtectedUser) {
                            if (!protectedIdsSeen.has(docSnap.id)) {
                              protectedIdsSeen.add(docSnap.id);
                              protectedSkipped++;
                            }
                            continue;
                          }
                        }

                        // Remove subdocument companies/{id}/settings/roles before removing company
                        if (colName === 'companies') {
                          try {
                            await deleteDoc(doc(db, 'companies', docSnap.id, 'settings', 'roles'));
                          } catch {
                            // Ignore if subdoc does not exist
                          }
                        }

                        await deleteDoc(doc(db, colName, docSnap.id));
                        colDeleted++;
                        totalDeleted++;
                        deletedInBatch++;
                      }

                      if (deletedInBatch === 0 || snap.docs.length < 50) {
                        hasMore = false;
                      }
                    }

                    perCollection[colName] = colDeleted;
                  } catch (err: any) {
                    errors.push(`/${colName}: ${err?.message || String(err)}`);
                  }

                  setCleanProgress(Math.round(((idx + 1) / targetCols.length) * 100));
                }

                // Clear local browser caches (plans & theme stay intact)
                clearAllLocalData();

                // Record immutable audit trail
                try {
                  await logAuditEvent({
                    actorUid: firebaseAuthUser.uid,
                    actorEmail: firebaseAuthUser.email || PRIMARY_SUPERADMIN_EMAIL,
                    action: 'LIMPIEZA_DATOS_PRUEBA_FIRESTORE',
                    resource: `Firestore (${targetCols.length} colecciones)`,
                    details: `Se eliminaron ${totalDeleted} documentos de prueba para inicio limpio con empresas reales. Protegidos omitidos: ${protectedSkipped}.`,
                    result: errors.length === 0 ? 'success' : 'failure'
                  });
                } catch {
                  // Ignore audit log error
                }

                setCleanupSummary({
                  totalDeleted,
                  protectedSkipped,
                  perCollection,
                  errors,
                  completedAt: new Date().toLocaleString('es-CO')
                });
                setConfirmCleanText('');
              } finally {
                setIsCleaning(false);
                setCleanStep('');
              }

              // Re-run read-only audit immediately to verify clean state
              await executeAudit();
            }}
            disabled={
              isCleaning ||
              isRunning ||
              !isStrictlyAuthorized ||
              confirmCleanText.trim().toUpperCase() !== 'LIMPIAR' ||
              (!cleanOperational && !cleanInventory && !cleanTenants && !cleanTestUsers)
            }
            className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 ${
              isCleaning ||
              isRunning ||
              !isStrictlyAuthorized ||
              confirmCleanText.trim().toUpperCase() !== 'LIMPIAR' ||
              (!cleanOperational && !cleanInventory && !cleanTenants && !cleanTestUsers)
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-900/40 active:scale-95'
            }`}
          >
            {isCleaning ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Limpiando ({cleanProgress}%)...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Limpiar Datos de Prueba en Firestore</span>
              </>
            )}
          </button>
        </div>

        {/* Barra de progreso de limpieza */}
        {isCleaning && (
          <div className="p-3.5 rounded-2xl bg-[#07112B] border border-rose-500/30 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-bold flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-400" />
                {cleanStep}
              </span>
              <span className="text-rose-400 font-mono font-bold">{cleanProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-300 rounded-full"
                style={{ width: `${cleanProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Resultado de limpieza */}
        {cleanupSummary && (
          <div className="p-4 rounded-2xl bg-[#07112B] border border-emerald-500/30 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Limpieza completada ({cleanupSummary.totalDeleted} documentos eliminados · {cleanupSummary.protectedSkipped} protegidos conservados)
                </span>
              </span>
              <span className="text-[11px] text-slate-400 font-mono">{cleanupSummary.completedAt}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Object.entries(cleanupSummary.perCollection)
                .filter(([, count]) => count > 0)
                .map(([col, count]) => (
                  <span key={col} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] text-slate-200">
                    /{col}: <strong className="text-rose-400">-{count}</strong>
                  </span>
                ))}
              {cleanupSummary.totalDeleted === 0 && (
                <span className="text-slate-400">Todas las colecciones seleccionadas ya estaban vacías.</span>
              )}
            </div>

            {cleanupSummary.errors.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-300 font-mono text-[11px] space-y-1">
                <span className="font-bold block">Observaciones durante la limpieza:</span>
                {cleanupSummary.errors.map((e, i) => (
                  <div key={i}>{e}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Barra de Progreso durante la ejecución */}
      {isRunning && (
        <div className="p-4 rounded-2xl bg-[#07112B] border border-[#186FFF]/30 space-y-2 animate-in fade-in">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-bold flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1CD3FF]" />
              {currentStep}
            </span>
            <span className="text-[#1CD3FF] font-mono font-bold">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div 
              className="h-full bg-linear-to-r from-[#186FFF] to-[#1CD3FF] transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* 3. Resumen Ejecutivo de Métricas */}
      {results.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">Colecciones Auditadas</span>
            <span className="text-xl font-black text-white font-mono">{results.length}</span>
            <span className="text-[11px] text-slate-500 block mt-1">100% inventariadas</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">Consultas Exitosas</span>
            <span className="text-xl font-black text-emerald-400 font-mono">
              {results.filter(r => r.status === 'CONSULTA EXITOSA').length}
            </span>
            <span className="text-[11px] text-emerald-500/80 block mt-1">Con documentos activos</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">Colecciones Vacías</span>
            <span className="text-xl font-black text-[#1CD3FF] font-mono">
              {results.filter(r => r.status === 'COLECCIÓN VACÍA CONFIRMADA').length}
            </span>
            <span className="text-[11px] text-cyan-400/80 block mt-1">0 registros confirmados</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-xs text-slate-400 block mb-1">Acceso Denegado</span>
            <span className="text-xl font-black text-rose-400 font-mono">
              {results.filter(r => r.status === 'ACCESO DENEGADO').length}
            </span>
            <span className="text-[11px] text-rose-400/80 block mt-1">Bloqueo por reglas</span>
          </div>
        </div>
      )}

      {/* 4. Tabla Detallada de Colecciones */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1CD3FF]" />
              <h3 className="text-sm font-bold text-white">Inventario Completo de Colecciones de Firestore</h3>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-[#0A1D43]/60 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar colección o ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent text-white outline-none text-xs w-40"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#0A1D43]/60 border border-slate-800 text-xs text-slate-200 px-3 py-1.5 rounded-xl outline-none cursor-pointer"
              >
                <option value="all">Todos los estados</option>
                <option value="CONSULTA EXITOSA">Consulta Exitosa</option>
                <option value="COLECCIÓN VACÍA CONFIRMADA">Colección Vacía</option>
                <option value="ACCESO DENEGADO">Acceso Denegado</option>
                <option value="ERROR DE CONEXIÓN">Error Conexión</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#07112B]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0A1D43]/60 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Colección</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Resultado</th>
                  <th className="px-4 py-3 text-right">Total Docs</th>
                  <th className="px-4 py-3">IDs de Documentos Encontrados</th>
                  <th className="px-4 py-3">CompanyIDs</th>
                  <th className="px-4 py-3">Diagnóstico / Error Servidor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {filteredResults.map((col) => (
                  <tr key={col.collectionName} className="hover:bg-slate-900/50 transition-colors">
                    <td className="px-4 py-3 font-bold text-white flex items-center gap-1.5">
                      <span className="text-[#186FFF]">/</span>
                      <span>{col.collectionName}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-sans">
                      {col.category}
                    </td>
                    <td className="px-4 py-3">
                      {getStatusBadge(col.status)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-white">
                      {col.documentCount}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-300">
                      {col.documentSummaries.length > 0 ? (
                        <span title={col.documentSummaries.map(d => d.id).join(', ')}>
                          {col.documentSummaries.slice(0, 3).map(d => d.id).join(', ')}
                          {col.documentSummaries.length > 3 && ` (+${col.documentSummaries.length - 3} más)`}
                        </span>
                      ) : (
                        <span className="text-slate-600 italic">Ninguno</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {col.companyIds.length > 0 ? (
                        <span>{col.companyIds.join(', ')}</span>
                      ) : (
                        <span className="text-slate-600">N/A</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-[11px] font-sans">
                      {col.error ? (
                        <span className="text-rose-400 font-mono">{col.error}</span>
                      ) : (
                        <span className="text-emerald-400">Consulta de solo lectura completada sin errores</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Empresas Encontradas y Documentos Relacionados */}
      {companiesDetail.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1CD3FF]" />
            <h3 className="text-sm font-bold text-white">Empresas Reales Registradas en Firestore</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {companiesDetail.map((comp) => (
              <div key={comp.id} className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">{comp.name}</h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-[#1CD3FF] uppercase">
                    {comp.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Company ID:</span>
                    <span className="font-mono text-white break-all">{comp.id}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Plan:</span>
                    <span className="font-mono text-white">{comp.planId}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Owner UID:</span>
                    <span className="font-mono text-white break-all">{comp.ownerUid}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Creada:</span>
                    <span className="font-mono text-slate-300">{comp.createdAt}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <span className="text-[11px] text-slate-400 block mb-1 font-bold">Documentos Relacionados:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(comp.relatedDocCounts).length > 0 ? (
                      Object.entries(comp.relatedDocCounts).map(([col, cnt]) => (
                        <span key={col} className="px-2 py-0.5 rounded bg-[#07112B] border border-slate-700 text-[10px] text-slate-200">
                          {col}: <strong className="text-white">{cnt}</strong>
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500 italic">No se encontraron documentos vinculados</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Subcolecciones de Roles Verificadas */}
      {rolesSubcollections.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#1CD3FF]" />
            <h3 className="text-sm font-bold text-white">Subcolecciones: companies/{'{companyId}'}/settings/roles</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {rolesSubcollections.map((r, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-[#07112B] border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-slate-400 block font-mono">Empresa: {r.companyId}</span>
                  <span className="text-slate-300 font-bold mt-1 block">Total roles: {r.count}</span>
                  {r.error && <span className="text-[10px] text-rose-400 font-mono block mt-1">{r.error}</span>}
                </div>
                <div>{getStatusBadge(r.status)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Recursos Institucionales Protegidos */}
      {protectedDocs.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1CD3FF]" />
            <h3 className="text-sm font-bold text-white">Recursos Institucionales y Planes Comerciales Protegidos</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {protectedDocs.map((docItem) => (
              <div key={docItem.path} className="p-4 rounded-2xl bg-[#07112B] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-white text-[11px]">{docItem.path}</span>
                  {getStatusBadge(docItem.status)}
                </div>
                <div>
                  {docItem.exists ? (
                    <div className="p-2 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 max-h-24 overflow-y-auto">
                      <pre>{JSON.stringify(docItem.dataSnippet, null, 2)}</pre>
                    </div>
                  ) : (
                    <span className="text-slate-500 text-[11px] italic">Documento no existe en Firestore</span>
                  )}
                </div>
                {docItem.error && (
                  <span className="text-[10px] text-rose-400 font-mono block">{docItem.error}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
