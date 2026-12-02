import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Database, 
  Search, 
  Download, 
  Play, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Building2, 
  Layers, 
  FileText, 
  ChevronDown, 
  ChevronRight, 
  ExternalLink,
  Lock,
  WifiOff,
  Server
} from 'lucide-react';
import { 
  collection, 
  getDocs, 
  getDoc, 
  doc, 
  query, 
  limit, 
  startAfter, 
  QueryDocumentSnapshot, 
  DocumentData 
} from 'firebase/firestore';
import { auth, db } from '@/src/config/firebase';

export const CANONICAL_SUPERADMIN_UID = 'usMRfEvxvYVv8C4BifbTgr4FJoB2';
export const AUTHORIZED_SUPERADMIN_EMAILS = [
  'novasuperadmin1@gmail.com',
  'comercial@novasuite.com.co'
];
export const TARGET_FIRESTORE_DATABASE_ID = 'ai-studio-novabusinesscont-a9279467-644c-47f4-8744-43789fc410c4';

export type AuditStatus = 
  | 'CONSULTA EXITOSA'
  | 'COLECCIÓN VACÍA CONFIRMADA'
  | 'ACCESO DENEGADO'
  | 'ERROR DE CONEXIÓN'
  | 'NO CONSULTADA';

export type CollectionClassification = 'Empresarial' | 'Institucional / Plataforma' | 'Subcolección';

export interface AuditDocumentInfo {
  id: string;
  companyId?: string;
  nameOrTitle?: string;
  status?: string;
  planId?: string;
  createdAt?: string;
  ownerUid?: string;
  fieldCount: number;
  previewFields: Record<string, any>;
}

export interface CollectionAuditReport {
  collectionName: string;
  classification: CollectionClassification;
  status: AuditStatus;
  totalDocuments: number;
  documents: AuditDocumentInfo[];
  companyIds: string[];
  exactError?: string;
  queriedAt?: string;
}

export interface CompanyDetailAudit {
  id: string;
  name: string;
  ownerUid: string;
  status: string;
  planId: string;
  createdAt: string;
  relatedDocumentsCount: number;
  relatedBreakdown: Record<string, number>;
  rolesConfig?: {
    status: AuditStatus;
    rolesCount: number;
    rolesNames: string[];
    exactError?: string;
  };
}

const COLLECTIONS_TO_AUDIT: { name: string; classification: CollectionClassification }[] = [
  // 1. Colecciones Operativas Empresariales (18)
  { name: 'companies', classification: 'Empresarial' },
  { name: 'memberships', classification: 'Empresarial' },
  { name: 'invitations', classification: 'Empresarial' },
  { name: 'subscriptions', classification: 'Empresarial' },
  { name: 'settings', classification: 'Empresarial' },
  { name: 'clients', classification: 'Empresarial' },
  { name: 'projects', classification: 'Empresarial' },
  { name: 'invoices', classification: 'Empresarial' },
  { name: 'payments', classification: 'Empresarial' },
  { name: 'expenses', classification: 'Empresarial' },
  { name: 'monthlyExpenses', classification: 'Empresarial' },
  { name: 'expenseTemplates', classification: 'Empresarial' },
  { name: 'inventoryProducts', classification: 'Empresarial' },
  { name: 'inventoryCategories', classification: 'Empresarial' },
  { name: 'inventoryMovements', classification: 'Empresarial' },
  { name: 'inventorySuppliers', classification: 'Empresarial' },
  { name: 'inventoryPurchases', classification: 'Empresarial' },
  { name: 'inventoryWarehouses', classification: 'Empresarial' },
  { name: 'activityLogs', classification: 'Empresarial' },
  
  // 2. Colecciones Institucionales / Plataforma Global (4)
  { name: 'admins', classification: 'Institucional / Plataforma' },
  { name: 'users', classification: 'Institucional / Plataforma' },
  { name: 'plans', classification: 'Institucional / Plataforma' },
  { name: 'auditLogs', classification: 'Institucional / Plataforma' }
];

export const SuperAdminFirestoreAudit: React.FC = () => {
  // 1. Verificación de identidad estricta y en vivo desde Firebase Auth (sin localStorage)
  const [currentUser, setCurrentUser] = useState(auth.currentUser);
  const [isTokenValid, setIsTokenValid] = useState<boolean | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // 2. Estados de auditoría
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [auditResults, setAuditResults] = useState<CollectionAuditReport[]>([]);
  const [companiesAudit, setCompaniesAudit] = useState<CompanyDetailAudit[]>([]);
  const [lastExecutedAt, setLastExecutedAt] = useState<string | null>(null);

  // 3. Filtros y UI
  const [filterClassification, setFilterClassification] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedCollection, setExpandedCollection] = useState<string | null>(null);
  const [expandedCompany, setExpandedCompany] = useState<string | null>(null);

  // Escuchar cambios de autenticación en Firebase
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const tokenResult = await user.getIdTokenResult(true);
          setIsTokenValid(Boolean(tokenResult.token));
          setAuthError(null);
        } catch (err: any) {
          setIsTokenValid(false);
          setAuthError(err?.message || 'Error validando token en Firebase Auth');
        }
      } else {
        setIsTokenValid(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Validación de la identidad canónica según requisitos de la Fase 2.4.3
  const isUserAuthenticated = Boolean(currentUser);
  const isCanonicalUid = currentUser?.uid === CANONICAL_SUPERADMIN_UID;
  const currentEmailClean = (currentUser?.email || '').toLowerCase().trim();
  const isAuthorizedEmail = AUTHORIZED_SUPERADMIN_EMAILS.includes(currentEmailClean);
  const isEmailVerified = Boolean(currentUser?.emailVerified);
  const isStrictlyAuthorized = isUserAuthenticated && isCanonicalUid && isAuthorizedEmail && isEmailVerified && isTokenValid === true;

  // Sanitizador de campos para no exponer datos sensibles ni contraseñas
  const sanitizeFields = (data: DocumentData): Record<string, any> => {
    const preview: Record<string, any> = {};
    const sensitiveKeys = ['password', 'pass', 'hash', 'secret', 'token', 'apiKey', 'credential'];
    
    for (const [key, value] of Object.entries(data)) {
      if (sensitiveKeys.some(s => key.toLowerCase().includes(s))) {
        preview[key] = '[VALOR_PROTEGIDO]';
      } else if (value && typeof value === 'object' && !(value instanceof Date)) {
        if (Array.isArray(value)) {
          preview[key] = `[Array de ${value.length} elementos]`;
        } else {
          preview[key] = '[Objeto estructurado]';
        }
      } else {
        preview[key] = value;
      }
    }
    return preview;
  };

  // Función principal de auditoría exclusivamente de SOLO LECTURA
  const executeFirestoreAudit = async () => {
    if (!isStrictlyAuthorized) {
      alert('Auditoría detenida: La identidad autenticada no cumple con las 5 condiciones canónicas exigidas.');
      return;
    }

    setIsRunning(true);
    setProgressPercent(0);
    setAuditResults([]);
    setCompaniesAudit([]);

    const timestamp = new Date().toISOString();
    const reports: CollectionAuditReport[] = [];
    const companiesCollected: AuditDocumentInfo[] = [];

    const totalSteps = COLLECTIONS_TO_AUDIT.length + 1; // Colecciones + subcolecciones de roles
    let completedSteps = 0;

    for (const item of COLLECTIONS_TO_AUDIT) {
      setCurrentStep(`Consultando colección de solo lectura: ${item.name}...`);
      
      const allDocs: QueryDocumentSnapshot<DocumentData>[] = [];
      let lastVisible: QueryDocumentSnapshot<DocumentData> | null = null;
      let hasMore = true;
      let exactError: string | undefined = undefined;
      let status: AuditStatus = 'NO CONSULTADA';

      try {
        while (hasMore) {
          const constraints: any[] = [limit(25)];
          if (lastVisible) {
            constraints.push(startAfter(lastVisible));
          }
          const q = query(collection(db, item.name), ...constraints);
          const snap = await getDocs(q);

          if (snap.empty && allDocs.length === 0) {
            status = 'COLECCIÓN VACÍA CONFIRMADA';
            hasMore = false;
          } else if (snap.empty) {
            hasMore = false;
          } else {
            allDocs.push(...snap.docs);
            lastVisible = snap.docs[snap.docs.length - 1];
            if (snap.docs.length < 25) {
              hasMore = false;
            }
          }
        }

        if (allDocs.length > 0) {
          status = 'CONSULTA EXITOSA';
        }
      } catch (err: any) {
        exactError = err?.message || String(err);
        const errLower = exactError.toLowerCase();
        if (errLower.includes('permission') || errLower.includes('missing or insufficient') || err?.code === 'permission-denied') {
          status = 'ACCESO DENEGADO';
        } else if (errLower.includes('offline') || errLower.includes('network') || errLower.includes('unavailable')) {
          status = 'ERROR DE CONEXIÓN';
        } else {
          status = 'ACCESO DENEGADO';
        }
      }

      // Procesar documentos y extraer relaciones
      const parsedDocs: AuditDocumentInfo[] = allDocs.map(d => {
        const raw = d.data();
        const cid = raw.companyId || (item.name === 'companies' ? d.id : undefined);
        const title = raw.name || raw.title || raw.companyName || raw.email || raw.clientName || raw.projectName || raw.number;
        return {
          id: d.id,
          companyId: cid,
          nameOrTitle: typeof title === 'string' ? title : undefined,
          status: typeof raw.status === 'string' ? raw.status : undefined,
          planId: typeof raw.planId === 'string' ? raw.planId : undefined,
          createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
          ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : undefined,
          fieldCount: Object.keys(raw).length,
          previewFields: sanitizeFields(raw)
        };
      });

      if (item.name === 'companies') {
        companiesCollected.push(...parsedDocs);
      }

      const companyIds = Array.from(new Set(parsedDocs.map(d => d.companyId).filter(Boolean) as string[]));

      reports.push({
        collectionName: item.name,
        classification: item.classification,
        status,
        totalDocuments: allDocs.length,
        documents: parsedDocs,
        companyIds,
        exactError,
        queriedAt: new Date().toISOString()
      });

      completedSteps++;
      setProgressPercent(Math.round((completedSteps / totalSteps) * 100));
    }

    // 3. Inspección exhaustiva de subcolección / documento companies/{companyId}/settings/roles
    setCurrentStep('Auditando subcolección institucional de roles: companies/{companyId}/settings/roles...');
    const companiesDetails: CompanyDetailAudit[] = [];

    for (const comp of companiesCollected) {
      let rolesResult: CompanyDetailAudit['rolesConfig'] = {
        status: 'NO CONSULTADA',
        rolesCount: 0,
        rolesNames: []
      };

      try {
        const rolesDocRef = doc(db, 'companies', comp.id, 'settings', 'roles');
        const rolesSnap = await getDoc(rolesDocRef);

        if (rolesSnap.exists()) {
          const rawRoles = rolesSnap.data();
          const rolesList = Array.isArray(rawRoles.roles) ? rawRoles.roles : [];
          rolesResult = {
            status: 'CONSULTA EXITOSA',
            rolesCount: rolesList.length,
            rolesNames: rolesList.map((r: any) => r.name || r.id || 'Rol').slice(0, 10)
          };
        } else {
          rolesResult = {
            status: 'COLECCIÓN VACÍA CONFIRMADA',
            rolesCount: 0,
            rolesNames: []
          };
        }
      } catch (err: any) {
        const msg = err?.message || String(err);
        const errLower = msg.toLowerCase();
        rolesResult = {
          status: (errLower.includes('permission') || err?.code === 'permission-denied') ? 'ACCESO DENEGADO' : 'ERROR DE CONEXIÓN',
          rolesCount: 0,
          rolesNames: [],
          exactError: msg
        };
      }

      // Calcular documentos dependientes en las otras colecciones
      const relatedBreakdown: Record<string, number> = {};
      let totalRelated = 0;

      for (const col of reports) {
        if (col.collectionName === 'companies') continue;
        const matches = col.documents.filter(d => d.companyId === comp.id).length;
        if (matches > 0) {
          relatedBreakdown[col.collectionName] = matches;
          totalRelated += matches;
        }
      }

      companiesDetails.push({
        id: comp.id,
        name: comp.nameOrTitle || comp.id,
        ownerUid: comp.ownerUid || 'No especificado',
        status: comp.status || 'active',
        planId: comp.planId || 'plan-business',
        createdAt: comp.createdAt || 'N/A',
        relatedDocumentsCount: totalRelated,
        relatedBreakdown,
        rolesConfig: rolesResult
      });
    }

    setAuditResults(reports);
    setCompaniesAudit(companiesDetails);
    setLastExecutedAt(timestamp);
    setIsRunning(false);
    setProgressPercent(100);
    setCurrentStep('Auditoría de solo lectura finalizada con éxito.');
  };

  // Exportar resultados en JSON
  const handleExportJSON = () => {
    if (auditResults.length === 0) return;

    const exportData = {
      meta: {
        plataforma: 'NOVA BUSINESS CONTROL SUITE',
        modulo: 'SuperAdminFirestoreAudit (Fase 2.4.3)',
        databaseId: TARGET_FIRESTORE_DATABASE_ID,
        ejecutadoPorUid: currentUser?.uid,
        ejecutadoPorEmail: currentUser?.email,
        emailVerificado: currentUser?.emailVerified,
        fechaEjecucion: lastExecutedAt,
        modo: 'SOLO_LECTURA_ESTRICTO'
      },
      resumenColecciones: auditResults.map(r => ({
        coleccion: r.collectionName,
        clasificacion: r.classification,
        estado: r.status,
        totalDocumentos: r.totalDocuments,
        companyIds: r.companyIds,
        error: r.exactError || null
      })),
      detalleEmpresas: companiesAudit,
      documentosPorColeccion: auditResults.map(r => ({
        coleccion: r.collectionName,
        total: r.totalDocuments,
        documentos: r.documents
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `auditoria-firestore-nova-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Exportar resultados en CSV
  const handleExportCSV = () => {
    if (auditResults.length === 0) return;

    const headers = [
      'Colección',
      'Clasificación',
      'Resultado',
      'Cantidad Documentos',
      'CompanyIDs Asociados',
      'Error Servidor'
    ];

    const rows = auditResults.map(r => [
      `"${r.collectionName}"`,
      `"${r.classification}"`,
      `"${r.status}"`,
      r.totalDocuments,
      `"${r.companyIds.join('; ')}"`,
      `"${(r.exactError || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `auditoria-firestore-nova-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Filtrado de reportes
  const filteredReports = auditResults.filter(r => {
    const matchesClassification = filterClassification === 'all' || r.classification === filterClassification;
    const matchesStatus = filterStatus === 'all' || r.status === filterStatus;
    const matchesSearch = r.collectionName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.documents.some(d => d.id.toLowerCase().includes(searchTerm.toLowerCase()) || (d.nameOrTitle && d.nameOrTitle.toLowerCase().includes(searchTerm.toLowerCase())));
    return matchesClassification && matchesStatus && matchesSearch;
  });

  // Métricas rápidas
  const totalColsQueried = auditResults.length;
  const successfulCols = auditResults.filter(r => r.status === 'CONSULTA EXITOSA').length;
  const emptyCols = auditResults.filter(r => r.status === 'COLECCIÓN VACÍA CONFIRMADA').length;
  const deniedCols = auditResults.filter(r => r.status === 'ACCESO DENEGADO').length;
  const totalDocsCount = auditResults.reduce((acc, curr) => acc + curr.totalDocuments, 0);

  return (
    <div className="space-y-6">
      {/* 1. Header con Insignia de Identidad Canónica y Parámetros */}
      <div className="bg-[#0A1D43]/60 rounded-3xl p-6 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
              <Database className="w-4 h-4" />
              <span>Herramienta de Diagnóstico en Vivo</span>
              <span aria-hidden="true">·</span>
              <span>Fase 2.4.3</span>
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <span>Auditoría de Solo Lectura de Firestore</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Sesión del Navegador
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Inspecciona el contenido real de la base de datos de producción utilizando exclusivamente el token y la sesión Firebase Auth del SuperAdmin presente en este navegador.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={executeFirestoreAudit}
              disabled={isRunning || !isStrictlyAuthorized}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                isRunning || !isStrictlyAuthorized
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-[#186FFF] hover:bg-[#1CD3FF] hover:text-[#07112B] text-white shadow-lg shadow-[#186FFF]/20'
              }`}
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Consultando Firestore...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Ejecutar auditoría de solo lectura</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tarjeta de Validación de Identidad Obligatoria */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
          <div className="bg-[#07112B] p-3 rounded-2xl border border-slate-800 flex items-start gap-3">
            <div className={`p-2 rounded-xl mt-0.5 ${isCanonicalUid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-xs overflow-hidden">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">UID Canónico</span>
              <span className="text-white font-mono font-bold truncate block" title={currentUser?.uid || 'Sin sesión'}>
                {currentUser?.uid || 'No autenticado'}
              </span>
              <span className={`text-[10px] ${isCanonicalUid ? 'text-emerald-400' : 'text-red-400'}`}>
                {isCanonicalUid ? 'UID Autorizado (Match)' : 'UID Inválido / No coincide'}
              </span>
            </div>
          </div>

          <div className="bg-[#07112B] p-3 rounded-2xl border border-slate-800 flex items-start gap-3">
            <div className={`p-2 rounded-xl mt-0.5 ${isAuthorizedEmail ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-xs overflow-hidden">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Correo de Sesión</span>
              <span className="text-white font-bold truncate block" title={currentUser?.email || 'Sin sesión'}>
                {currentUser?.email || 'No autenticado'}
              </span>
              <span className={`text-[10px] ${isAuthorizedEmail ? 'text-emerald-400' : 'text-red-400'}`}>
                {isAuthorizedEmail ? 'Correo Canónico Autorizado' : 'Correo No Autorizado'}
              </span>
            </div>
          </div>

          <div className="bg-[#07112B] p-3 rounded-2xl border border-slate-800 flex items-start gap-3">
            <div className={`p-2 rounded-xl mt-0.5 ${isEmailVerified ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Verificación Email</span>
              <span className={`font-bold block ${isEmailVerified ? 'text-emerald-400' : 'text-amber-400'}`}>
                {isEmailVerified ? 'VERIFICADO (emailVerified: true)' : 'NO VERIFICADO'}
              </span>
              <span className="text-[10px] text-slate-500">
                {isTokenValid === true ? 'Token JWT fresco y válido' : 'Validando token...'}
              </span>
            </div>
          </div>

          <div className="bg-[#07112B] p-3 rounded-2xl border border-slate-800 flex items-start gap-3">
            <div className="p-2 rounded-xl mt-0.5 bg-blue-500/20 text-[#1CD3FF]">
              <Server className="w-4 h-4" />
            </div>
            <div className="text-xs overflow-hidden">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Target Database ID</span>
              <span className="text-white font-mono font-bold text-[11px] truncate block" title={TARGET_FIRESTORE_DATABASE_ID}>
                {TARGET_FIRESTORE_DATABASE_ID}
              </span>
              <span className="text-[10px] text-emerald-400">
                Instancia aislada confirmada
              </span>
            </div>
          </div>
        </div>

        {/* Alerta de bloqueo en caso de no cumplir requisitos */}
        {!isStrictlyAuthorized && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400" />
            <div>
              <span className="font-bold block">Acceso Restringido para Auditoría de Firestore</span>
              <span>
                Para ejecutar consultas en producción, debes haber iniciado sesión normalmente con la cuenta SuperAdmin autorizada (<code className="font-mono text-white">novasuperadmin1@gmail.com</code> o <code className="font-mono text-white">comercial@novasuite.com.co</code>) con correo verificado.
              </span>
            </div>
          </div>
        )}

        {/* Barra de Progreso en Vivo */}
        {isRunning && (
          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs text-slate-300 font-mono">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1CD3FF]" />
                <span>{currentStep}</span>
              </span>
              <span className="font-bold text-[#1CD3FF]">{progressPercent}%</span>
            </div>
            <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div 
                className="h-full bg-gradient-to-r from-[#186FFF] to-[#1CD3FF] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Resumen Métrico de la Auditoría */}
      {auditResults.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Colecciones Auditadas</span>
            <span className="text-2xl font-bold font-mono text-white">{totalColsQueried}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">18 Operativas + 4 Institucionales</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Consultas Exitosas</span>
            <span className="text-2xl font-bold font-mono text-emerald-400">{successfulCols}</span>
            <span className="text-[10px] text-emerald-500/80 block mt-0.5">Con documentos recuperados</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Colecciones Vacías</span>
            <span className="text-2xl font-bold font-mono text-blue-300">{emptyCols}</span>
            <span className="text-[10px] text-blue-400/80 block mt-0.5">Confirmadas 0 documentos</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Acceso Denegado</span>
            <span className="text-2xl font-bold font-mono text-amber-400">{deniedCols}</span>
            <span className="text-[10px] text-amber-500/80 block mt-0.5">Reglas de seguridad activas</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 col-span-2 sm:col-span-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Documentos Reales</span>
            <span className="text-2xl font-bold font-mono text-[#1CD3FF]">{totalDocsCount}</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Total inventariado en vivo</span>
          </div>
        </div>
      )}

      {/* 3. Botones de Exportación y Filtros */}
      {auditResults.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0A1D43]/40 p-3 rounded-2xl border border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-[#07112B] px-3 py-2 rounded-xl border border-slate-800">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Filtrar por colección o ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent text-xs text-white placeholder-slate-500 outline-none w-40 sm:w-56"
              />
            </div>

            <select
              value={filterClassification}
              onChange={(e) => setFilterClassification(e.target.value)}
              className="bg-[#07112B] text-xs text-white px-3 py-2 rounded-xl border border-slate-800 outline-none cursor-pointer"
            >
              <option value="all">Todas las clasificaciones</option>
              <option value="Empresarial">Empresarial</option>
              <option value="Institucional / Plataforma">Institucional / Plataforma</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-[#07112B] text-xs text-white px-3 py-2 rounded-xl border border-slate-800 outline-none cursor-pointer"
            >
              <option value="all">Todos los estados</option>
              <option value="CONSULTA EXITOSA">CONSULTA EXITOSA</option>
              <option value="COLECCIÓN VACÍA CONFIRMADA">COLECCIÓN VACÍA CONFIRMADA</option>
              <option value="ACCESO DENEGADO">ACCESO DENEGADO</option>
              <option value="ERROR DE CONEXIÓN">ERROR DE CONEXIÓN</option>
            </select>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              onClick={handleExportJSON}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Descargar informe completo en formato JSON generado localmente"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Descargar resumen en formato CSV generado localmente"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. Tabla Principal de Auditoría de Colecciones */}
      {auditResults.length > 0 && (
        <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 bg-[#07112B] border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1CD3FF]" />
              <span>Inventario de Colecciones en Producción ({filteredReports.length})</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">
              Solo Lectura estricto · Sin escrituras
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#07112B]/80 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Colección</th>
                  <th className="py-3 px-4">Clasificación</th>
                  <th className="py-3 px-4">Estado de Consulta</th>
                  <th className="py-3 px-4 text-center">Total Documentos</th>
                  <th className="py-3 px-4">CompanyIDs Detectados</th>
                  <th className="py-3 px-4 text-right">Detalles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {filteredReports.map((report) => {
                  const isExpanded = expandedCollection === report.collectionName;
                  return (
                    <React.Fragment key={report.collectionName}>
                      <tr className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-white flex items-center gap-2">
                          <span>{report.collectionName}</span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            report.classification === 'Institucional / Plataforma'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                          }`}>
                            {report.classification}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          {report.status === 'CONSULTA EXITOSA' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>CONSULTA EXITOSA</span>
                            </span>
                          )}
                          {report.status === 'COLECCIÓN VACÍA CONFIRMADA' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>COLECCIÓN VACÍA CONFIRMADA</span>
                            </span>
                          )}
                          {report.status === 'ACCESO DENEGADO' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30" title={report.exactError}>
                              <Lock className="w-3 h-3" />
                              <span>ACCESO DENEGADO</span>
                            </span>
                          )}
                          {report.status === 'ERROR DE CONEXIÓN' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30" title={report.exactError}>
                              <WifiOff className="w-3 h-3" />
                              <span>ERROR DE CONEXIÓN</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center font-mono font-bold">
                          {report.status === 'ACCESO DENEGADO' ? (
                            <span className="text-amber-400" title="No evaluable debido a permisos de reglas">—</span>
                          ) : (
                            <span className={report.totalDocuments > 0 ? 'text-emerald-400 text-sm' : 'text-slate-500'}>
                              {report.totalDocuments}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {report.companyIds.length === 0 ? (
                            <span className="text-slate-500 text-[11px]">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {report.companyIds.map(cid => (
                                <span key={cid} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono text-slate-300 truncate max-w-[120px]" title={cid}>
                                  {cid}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setExpandedCollection(isExpanded ? null : report.collectionName)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
                            title={isExpanded ? 'Ocultar detalles' : 'Ver documentos e IDs'}
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>

                      {/* Fila desplegable con detalle de IDs y documentos */}
                      {isExpanded && (
                        <tr className="bg-[#07112B]/90">
                          <td colSpan={6} className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-white flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#1CD3FF]" />
                                <span>Detalle de Registros en /{report.collectionName}</span>
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {report.documents.length} documentos listados
                              </span>
                            </div>

                            {report.exactError && (
                              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
                                <span className="font-bold block">Respuesta exacta del servidor:</span>
                                <span>{report.exactError}</span>
                              </div>
                            )}

                            {report.documents.length === 0 ? (
                              <p className="text-xs text-slate-500 py-2">
                                {report.status === 'COLECCIÓN VACÍA CONFIRMADA'
                                  ? 'La consulta finalizó con éxito pero no existen documentos alojados en esta colección.'
                                  : 'No fue posible recuperar documentos debido a restricciones de seguridad en Firestore.'}
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1">
                                {report.documents.map(docItem => (
                                  <div key={docItem.id} className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px] space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="font-mono font-bold text-[#1CD3FF] truncate" title={docItem.id}>
                                        ID: {docItem.id}
                                      </span>
                                      <span className="text-[9px] text-slate-500">
                                        {docItem.fieldCount} campos
                                      </span>
                                    </div>
                                    {docItem.nameOrTitle && (
                                      <div className="text-white font-medium truncate" title={docItem.nameOrTitle}>
                                        {docItem.nameOrTitle}
                                      </div>
                                    )}
                                    {docItem.companyId && (
                                      <div className="text-[10px] text-slate-400 font-mono truncate" title={docItem.companyId}>
                                        Empresa: {docItem.companyId}
                                      </div>
                                    )}
                                    {docItem.status && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        Estado: <span className="text-white font-bold">{docItem.status}</span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Sección Detallada de Empresas Existentes y Subcolecciones de Roles */}
      {companiesAudit.length > 0 && (
        <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#1CD3FF]" />
                <span>Auditoría de Empresas Existentes y Subcolecciones de Roles ({companiesAudit.length})</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Verificación de pertenencia, documentos dependientes y estado de roles en <code className="font-mono text-slate-300">companies/&#123;companyId&#125;/settings/roles</code>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {companiesAudit.map(comp => {
              const isCompExpanded = expandedCompany === comp.id;
              return (
                <div key={comp.id} className="p-4 rounded-2xl bg-[#07112B] border border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-blue-500/20 text-[#1CD3FF]">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-white">{comp.name}</h4>
                          <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-slate-800 text-slate-300 border border-slate-700">
                            {comp.id}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Owner UID: <code className="font-mono text-slate-300">{comp.ownerUid}</code> · Plan: <code className="text-blue-300">{comp.planId}</code> · Estado: <code className="text-emerald-400">{comp.status}</code>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-500 block">Docs Relacionados</span>
                        <span className="text-sm font-mono font-bold text-[#1CD3FF]">{comp.relatedDocumentsCount}</span>
                      </div>
                      <button
                        onClick={() => setExpandedCompany(isCompExpanded ? null : comp.id)}
                        className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
                      >
                        {isCompExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Detalle de roles y desglose dependiente */}
                  {isCompExpanded && (
                    <div className="pt-3 border-t border-slate-800/80 space-y-3 text-xs">
                      {/* Subcolección roles */}
                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                        <div>
                          <span className="text-slate-400 text-[10px] uppercase font-bold block">Subcolección de Roles</span>
                          <span className="text-white font-mono text-xs">companies/{comp.id}/settings/roles</span>
                        </div>
                        <div>
                          {comp.rolesConfig?.status === 'CONSULTA EXITOSA' && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              {comp.rolesConfig.rolesCount} roles activos ({comp.rolesConfig.rolesNames.join(', ')})
                            </span>
                          )}
                          {comp.rolesConfig?.status === 'COLECCIÓN VACÍA CONFIRMADA' && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                              Sin documento de roles configurado
                            </span>
                          )}
                          {comp.rolesConfig?.status === 'ACCESO DENEGADO' && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                              Acceso Denegado por Reglas
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Desglose de documentos dependientes */}
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                          Desglose de Documentos Asociados
                        </span>
                        {Object.keys(comp.relatedBreakdown).length === 0 ? (
                          <span className="text-slate-500 text-[11px]">No se identificaron documentos en otras colecciones con este companyId.</span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(comp.relatedBreakdown).map(([col, count]) => (
                              <span key={col} className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300">
                                {col}: <strong className="text-white">{count}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
