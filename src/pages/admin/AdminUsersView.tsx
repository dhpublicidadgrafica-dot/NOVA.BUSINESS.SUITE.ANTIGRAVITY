import React, { useState } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  KeyRound, 
  UserCheck, 
  Lock, 
  Mail, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Loader2,
  ExternalLink
} from 'lucide-react';
import { 
  useAuth, 
  PRIMARY_SUPERADMIN_EMAIL, 
  PRIMARY_SUPERADMIN_UID, 
  TARGET_SUPERADMIN_EMAIL,
  SUPERADMIN_EMAILS 
} from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';

export const AdminUsersView: React.FC = () => {
  const { 
    user, 
    firebaseUser, 
    sendSuperAdminVerificationEmail, 
    reloadUserVerificationStatus,
    initiateSuperAdminEmailMigration,
    syncMigratedEmailStatus
  } = useAuth();
  const { addToast } = useToast();

  const [sendingEmail, setSendingEmail] = useState(false);
  const [reloadingStatus, setReloadingStatus] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Estados específicos para la Fase 1 de Migración
  const [migrationPassword, setMigrationPassword] = useState('');
  const [migratingEmail, setMigratingEmail] = useState(false);
  const [syncingMigration, setSyncingMigration] = useState(false);
  const [migrationFeedback, setMigrationFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Evaluar si la sesión actual corresponde de forma inequívoca al SuperAdmin autorizado
  const activeEmail = (firebaseUser?.email || user?.email || '').toLowerCase().trim();
  const isSuperAdminAccount = activeEmail === PRIMARY_SUPERADMIN_EMAIL || activeEmail === TARGET_SUPERADMIN_EMAIL;
  const isSuperAdminUid = firebaseUser?.uid === PRIMARY_SUPERADMIN_UID;
  const isAuthorizedActiveSession = isSuperAdminAccount && isSuperAdminUid;
  
  // Estado real de verificación de Firebase Auth
  const isEmailVerified = Boolean(firebaseUser?.emailVerified);
  const isAlreadyMigrated = activeEmail === TARGET_SUPERADMIN_EMAIL;

  const handleSendVerificationEmail = async () => {
    setFeedbackMessage(null);
    setSendingEmail(true);
    try {
      const result = await sendSuperAdminVerificationEmail();
      setFeedbackMessage({
        type: 'success',
        text: result.message
      });
      addToast(result.message, 'success');
    } catch (err: any) {
      const errorMsg = err.message || 'Error al enviar el correo de verificación.';
      setFeedbackMessage({
        type: 'error',
        text: errorMsg
      });
      addToast(errorMsg, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleReloadVerificationStatus = async () => {
    setFeedbackMessage(null);
    setReloadingStatus(true);
    try {
      const result = await reloadUserVerificationStatus();
      setFeedbackMessage({
        type: result.isVerified ? 'success' : 'info',
        text: result.message
      });
      addToast(result.message, result.isVerified ? 'success' : 'info');
    } catch (err: any) {
      const errorMsg = err.message || 'Error al actualizar el estado de verificación.';
      setFeedbackMessage({
        type: 'error',
        text: errorMsg
      });
      addToast(errorMsg, 'error');
    } finally {
      setReloadingStatus(false);
    }
  };

  const handleInitiateMigration = async (e: React.FormEvent) => {
    e.preventDefault();
    setMigrationFeedback(null);

    if (!migrationPassword.trim()) {
      const msg = 'Debes ingresar tu contraseña actual para reautenticar la operación de cambio de correo.';
      setMigrationFeedback({ type: 'error', text: msg });
      addToast(msg, 'error');
      return;
    }

    setMigratingEmail(true);
    try {
      const result = await initiateSuperAdminEmailMigration(migrationPassword, TARGET_SUPERADMIN_EMAIL);
      setMigrationFeedback({
        type: 'success',
        text: result.message
      });
      addToast(result.message, 'success');
      setMigrationPassword(''); // Limpiar contraseña de memoria
    } catch (err: any) {
      const errorMsg = err.message || 'Error al iniciar la migración del correo.';
      setMigrationFeedback({
        type: 'error',
        text: errorMsg
      });
      addToast(errorMsg, 'error');
    } finally {
      setMigratingEmail(false);
    }
  };

  const handleSyncMigration = async () => {
    setMigrationFeedback(null);
    setSyncingMigration(true);
    try {
      const result = await syncMigratedEmailStatus();
      setMigrationFeedback({
        type: result.isMigrated ? 'success' : 'info',
        text: result.message
      });
      addToast(result.message, result.isMigrated ? 'success' : 'info');
    } catch (err: any) {
      const errorMsg = err.message || 'Error al sincronizar el estado migrado.';
      setMigrationFeedback({
        type: 'error',
        text: errorMsg
      });
      addToast(errorMsg, 'error');
    } finally {
      setSyncingMigration(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-200">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#07112B] via-[#0A1D43] to-[#102A63] border border-[#186FFF]/20 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Seguridad de Plataforma</span>
            <span aria-hidden="true">·</span>
            <span>Control de Acceso</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Usuarios Administrativos y Permisos
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Gestión de identidades autorizadas con privilegios de Super Administrador para operar la plataforma central de NOVA.
          </p>
        </div>

        <div className="px-3.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-800/60 text-emerald-400 text-xs font-bold flex items-center gap-2 shrink-0">
          <ShieldCheck className="w-4 h-4" />
          <span>RBAC Activo</span>
        </div>
      </div>

      {/* Security Architecture Notice */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 text-xs text-slate-300 space-y-2">
          <div className="flex items-center gap-2 text-[#1CD3FF] font-bold text-sm">
            <Lock className="w-4 h-4" />
            <span>Política de SuperAdministrador Único</span>
          </div>
          <p className="leading-relaxed text-slate-400">
            La plataforma NOVA opera bajo una regla de cardinalidad estricta: <strong className="text-white">exactamente un (1) SuperAdministrador global</strong> autorizado (<code className="text-[#1CD3FF] font-mono">{PRIMARY_SUPERADMIN_EMAIL}</code>). No se permiten cuentas secundarias de administración global ni elevaciones de rol desde clientes.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 text-xs text-slate-300 space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <UserCheck className="w-4 h-4" />
            <span>Aislamiento de Administradores de Empresa</span>
          </div>
          <p className="leading-relaxed text-slate-400">
            Los administradores de cada empresa cliente (<strong className="text-white">ADMIN_EMPRESA</strong>) gestionan exclusivamente su propio espacio de trabajo. Sus credenciales y permisos están estrictamente confinados a su <code className="text-emerald-400 font-mono">companyId</code> sin acceso a esta consola global.
          </p>
        </div>
      </div>

      {/* SECCIÓN CRÍTICA: Verificación Oficial de Firebase Authentication */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-b from-[#0A1D43]/90 to-[#071633] border border-[#186FFF]/30 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider">
              <Mail className="w-4 h-4 text-[#1CD3FF]" />
              <span>Firebase Authentication · Verificación Oficial</span>
            </div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Verificación del SuperAdministrador Global
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              Control oficial del estado criptográfico <code className="text-[#1CD3FF] font-mono">emailVerified</code> en Firebase Authentication para la cuenta maestra de la suite.
            </p>
          </div>

          {/* Badge de Estado Oficial */}
          <div className="shrink-0 flex items-center">
            {isEmailVerified ? (
              <div className="px-4 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2.5 shadow-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="tracking-wide">CORREO VERIFICADO</span>
              </div>
            ) : (
              <div className="px-4 py-2 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-2.5 shadow-sm">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="tracking-wide">PENDIENTE DE VERIFICACIÓN</span>
              </div>
            )}
          </div>
        </div>

        {/* Metadatos de la Cuenta Autorizada */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#07112B]/70 border border-slate-800/70">
            <span className="text-slate-400 block text-[11px] mb-1 font-medium">Correo Electrónico Autorizado:</span>
            <span className="font-mono font-bold text-white text-xs">{PRIMARY_SUPERADMIN_EMAIL}</span>
          </div>
          <div className="p-3.5 rounded-xl bg-[#07112B]/70 border border-slate-800/70">
            <span className="text-slate-400 block text-[11px] mb-1 font-medium">UID Canónico de Firebase Auth:</span>
            <span className="font-mono text-[#1CD3FF] text-xs select-all">{PRIMARY_SUPERADMIN_UID}</span>
          </div>
        </div>

        {/* Feedback visual contextual */}
        {feedbackMessage && (
          <div 
            className={`p-4 rounded-2xl text-xs flex items-start gap-3 border transition-all ${
              feedbackMessage.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                : feedbackMessage.type === 'error'
                ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                : 'bg-blue-950/70 border-blue-500/40 text-blue-200'
            }`}
          >
            {feedbackMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
            {feedbackMessage.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
            {feedbackMessage.type === 'info' && <RefreshCw className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />}
            <div className="flex-1 leading-relaxed font-medium">
              {feedbackMessage.text}
            </div>
          </div>
        )}

        {/* Acciones de Verificación */}
        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400 leading-relaxed">
            {isEmailVerified ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Esta cuenta ya cumple con todas las directivas de seguridad criptográficas de Firebase.
              </span>
            ) : isAuthorizedActiveSession ? (
              <span>
                Presiona <strong>"Enviar Correo de Verificación"</strong> para recibir el enlace oficial de Firebase en tu bandeja de Gmail.
              </span>
            ) : (
              <span className="text-amber-400/90 font-medium flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                El envío solo está disponible cuando se inicia sesión con el SuperAdmin autorizado ({PRIMARY_SUPERADMIN_EMAIL}).
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Botón para enviar correo de verificación */}
            {!isEmailVerified && (
              <button
                type="button"
                onClick={handleSendVerificationEmail}
                disabled={sendingEmail || !isAuthorizedActiveSession}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-900/30 cursor-pointer transition-all active:scale-[0.98]"
                title={!isAuthorizedActiveSession ? "Acción exclusiva para la sesión de SuperAdmin" : "Enviar correo oficial de Firebase"}
              >
                {sendingEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Enviando correo...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 text-white" />
                    <span>ENVIAR CORREO DE VERIFICACIÓN</span>
                  </>
                )}
              </button>
            )}

            {/* Botón para recargar y sincronizar estado */}
            <button
              type="button"
              onClick={handleReloadVerificationStatus}
              disabled={reloadingStatus || !firebaseUser}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 hover:text-white border border-slate-700 text-xs font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              title="Sincronizar estado con Firebase tras hacer clic en el enlace del correo"
            >
              <RefreshCw className={`w-4 h-4 text-[#1CD3FF] ${reloadingStatus ? 'animate-spin' : ''}`} />
              <span>Actualizar Estado</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECCIÓN FASE 1: Preparación Controlada de Migración a Correo Corporativo */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-b from-[#0B1A3D]/95 to-[#07132B] border border-[#186FFF]/30 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider">
              <KeyRound className="w-4 h-4 text-[#1CD3FF]" />
              <span>Fase 1 · Preparación de Migración de Correo</span>
            </div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Migración a Correo Corporativo Oficial
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              Procedimiento oficial mediante <code className="text-[#1CD3FF] font-mono">verifyBeforeUpdateEmail</code> con reautenticación previa. Conserva exactamente el mismo UID de Firebase Authentication sin alterar permisos ni crear usuarios secundarios.
            </p>
          </div>

          <div className="shrink-0">
            {isAlreadyMigrated ? (
              <div className="px-4 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2 shadow-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>MIGRACIÓN COMPLETADA</span>
              </div>
            ) : (
              <div className="px-4 py-2 rounded-2xl bg-blue-500/15 border border-blue-500/40 text-[#1CD3FF] text-xs font-bold flex items-center gap-2 shadow-sm">
                <ShieldCheck className="w-4 h-4 text-[#1CD3FF] shrink-0" />
                <span>LISTO PARA PREPARACIÓN</span>
              </div>
            )}
          </div>
        </div>

        {/* Comparativa de Identidad y Garantía de UID */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#07112B]/80 border border-slate-800">
            <span className="text-slate-400 block text-[11px] mb-1 font-medium">Correo Actual (Origen):</span>
            <span className="font-mono font-bold text-white text-xs">{PRIMARY_SUPERADMIN_EMAIL}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#07112B]/80 border border-slate-800">
            <span className="text-[#1CD3FF] block text-[11px] mb-1 font-medium">Nuevo Correo Corporativo (Destino):</span>
            <span className="font-mono font-bold text-emerald-400 text-xs">{TARGET_SUPERADMIN_EMAIL}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#07112B]/80 border border-slate-800">
            <span className="text-slate-400 block text-[11px] mb-1 font-medium">UID Canónico (Invariable):</span>
            <span className="font-mono text-[#1CD3FF] text-xs select-all">{PRIMARY_SUPERADMIN_UID}</span>
          </div>
        </div>

        {/* Feedback visual contextual de migración */}
        {migrationFeedback && (
          <div 
            className={`p-4 rounded-2xl text-xs flex items-start gap-3 border transition-all ${
              migrationFeedback.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                : migrationFeedback.type === 'error'
                ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                : 'bg-blue-950/70 border-blue-500/40 text-blue-200'
            }`}
          >
            {migrationFeedback.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
            {migrationFeedback.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
            {migrationFeedback.type === 'info' && <RefreshCw className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />}
            <div className="flex-1 leading-relaxed font-medium">
              {migrationFeedback.text}
            </div>
          </div>
        )}

        {/* Formulario de Reautenticación y Ejecución */}
        {!isAlreadyMigrated && (
          <form onSubmit={handleInitiateMigration} className="space-y-4 pt-1">
            <div className="max-w-md">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#1CD3FF]" />
                <span>Contraseña actual del SuperAdministrador</span>
              </label>
              <input
                type="password"
                required
                value={migrationPassword}
                onChange={e => setMigrationPassword(e.target.value)}
                placeholder="Ingresa tu contraseña actual para reautenticar"
                className="w-full px-4 py-2.5 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-hidden focus:border-[#186FFF] focus:ring-1 focus:ring-[#186FFF]"
                disabled={migratingEmail || !isAuthorizedActiveSession}
              />
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                Por seguridad estricta, la contraseña se evalúa en memoria volátil con <code className="text-[#1CD3FF] font-mono">EmailAuthProvider</code> y nunca se registra ni almacena.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="text-[11px] text-slate-400 leading-relaxed max-w-xl">
                <span>
                  Al presionar <strong>"Iniciar Migración"</strong>, Firebase Authentication enviará el correo con enlace firmado a <code className="text-white font-mono">{TARGET_SUPERADMIN_EMAIL}</code>. Tu sesión actual con <code className="text-slate-300 font-mono">{PRIMARY_SUPERADMIN_EMAIL}</code> continuará funcionando al 100% hasta que confirmes el enlace.
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="submit"
                  disabled={migratingEmail || !isAuthorizedActiveSession || !migrationPassword.trim()}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-900/30 cursor-pointer transition-all active:scale-[0.98]"
                  title="Reautenticar y enviar enlace de confirmación a comercial@novasuite.com.co"
                >
                  {migratingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Reautenticando y solicitando...</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4 text-white" />
                      <span>INICIAR MIGRACIÓN A CORREO CORPORATIVO</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSyncMigration}
                  disabled={syncingMigration || !firebaseUser}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-200 hover:text-white border border-slate-700 text-xs font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                  title="Recargar credenciales desde Firebase para verificar si el enlace ya fue confirmado"
                >
                  <RefreshCw className={`w-4 h-4 text-emerald-400 ${syncingMigration ? 'animate-spin' : ''}`} />
                  <span>Comprobar Estado</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Guía de Recuperación y Contingencia */}
        <div className="p-4 rounded-2xl bg-[#07112B]/60 border border-slate-800/80 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center gap-2 text-slate-300 font-bold text-xs">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Estrategia de Recuperación y Contingencia</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-400 pl-1">
            <li>Si no visualizas el correo en tu bandeja principal de <code className="text-slate-300">{TARGET_SUPERADMIN_EMAIL}</code>, revisa la carpeta de <strong>Correo no deseado (Spam)</strong> o Promociones.</li>
            <li>Si el enlace expira o no llega, el acceso al sistema continúa intacto con tus credenciales actuales de <code className="text-slate-300">{PRIMARY_SUPERADMIN_EMAIL}</code>.</li>
            <li>Puedes reintentar la solicitud después de un breve lapso de tiempo si Firebase aplica limitación de tasa (<code className="text-slate-300">auth/too-many-requests</code>).</li>
          </ul>
        </div>
      </div>

      {/* Authorized SuperAdmins Table */}
      <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Único SuperAdministrador Global Autorizado</h3>
            <p className="text-xs text-slate-400">Identidad exclusiva con acceso global a la infraestructura, finanzas y empresas de NOVA</p>
          </div>
          <div className="text-[11px] font-bold px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
            Límite: 1 / 1
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#07112B] border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Correo Electrónico</th>
                <th className="py-3.5 px-4">Rol de Plataforma</th>
                <th className="py-3.5 px-4">Verificación</th>
                <th className="py-3.5 px-4">Estado de Sesión</th>
                <th className="py-3.5 px-4 text-right">Alcance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {SUPERADMIN_EMAILS.map((email) => {
                const isCurrent = (user?.email || firebaseUser?.email || '').toLowerCase() === email.toLowerCase();
                return (
                  <tr key={email} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-white flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                      {email}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                        SUPERADMIN_GLOBAL
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-1">
                        {isEmailVerified ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            CORREO VERIFICADO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            PENDIENTE DE VERIFICACIÓN
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 font-mono">
                          Firebase Rules + /admins/{PRIMARY_SUPERADMIN_UID}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold text-[11px]">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          Sesión Activa
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Autorizado (Inactivo)</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <span className="text-[10px] font-bold text-[#8F50FF] uppercase">
                        Consola Global
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
