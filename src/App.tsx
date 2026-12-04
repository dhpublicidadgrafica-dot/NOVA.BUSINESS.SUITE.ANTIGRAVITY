import React from 'react';
import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth, PRIMARY_SUPERADMIN_UID, isSuperAdminEmail } from '@/src/context/AuthContext';
import { ThemeProvider } from '@/src/context/ThemeContext';
import { ToastProvider } from '@/src/context/ToastContext';
import { TenantProvider, useTenant } from '@/src/context/TenantContext';
import { BrandProvider } from '@/src/context/BrandContext';
import { AppLayout } from '@/src/components/layout/AppLayout';
import { AppModuleId } from '@/src/types';
import { Login } from '@/src/pages/Login';
import { Dashboard } from '@/src/pages/Dashboard';
import { Projects } from '@/src/pages/Projects';
import { Sales } from '@/src/pages/Sales';
import { ProjectDetail } from '@/src/pages/ProjectDetail';
import { Clients } from '@/src/pages/Clients';
import { ClientDetail } from '@/src/pages/ClientDetail';
import { Invoices } from '@/src/pages/Invoices';
import { Payments } from '@/src/pages/Payments';
import { Expenses } from '@/src/pages/Expenses';
import { MonthlyExpenses } from '@/src/pages/MonthlyExpenses';
import { Balance } from '@/src/pages/Balance';
import { Reports } from '@/src/pages/Reports';
import { Inventory } from '@/src/pages/Inventory';
import { Settings } from '@/src/pages/Settings';
import { Register } from '@/src/pages/Register';
import { ForgotPassword } from '@/src/pages/ForgotPassword';
import { Plans } from '@/src/pages/Plans';
import { SelectWorkspace } from '@/src/pages/SelectWorkspace';
import { SuperAdminLayout } from '@/src/components/admin/SuperAdminLayout';
import { AdminDashboardView } from '@/src/pages/admin/AdminDashboardView';
import { AdminCompaniesView } from '@/src/pages/admin/AdminCompaniesView';
import { AdminRequestsView } from '@/src/pages/admin/AdminRequestsView';
import { AdminPlansView } from '@/src/pages/admin/AdminPlansView';
import { AdminSubscriptionsView } from '@/src/pages/admin/AdminSubscriptionsView';
import { AdminSalesView } from '@/src/pages/admin/AdminSalesView';
import { AdminPaymentsView } from '@/src/pages/admin/AdminPaymentsView';
import { AdminPortfolioView } from '@/src/pages/admin/AdminPortfolioView';
import { AdminInvoicesView } from '@/src/pages/admin/AdminInvoicesView';
import { AdminFinancesView } from '@/src/pages/admin/AdminFinancesView';
import { AdminBalanceView } from '@/src/pages/admin/AdminBalanceView';
import { AdminUsersView } from '@/src/pages/admin/AdminUsersView';
import { AdminAuditView } from '@/src/pages/admin/AdminAuditView';
import { AdminSettingsView } from '@/src/pages/admin/AdminSettingsView';
import { SuperAdminFirestoreAudit } from '@/src/pages/admin/SuperAdminFirestoreAudit';
import { LoadingState } from '@/src/components/common/LoadingState';
import { LockedModuleView } from '@/src/components/common/LockedModuleView';
import { ShieldAlert, ShieldCheck, Mail, RefreshCw, LogOut, Loader2, ArrowLeft } from 'lucide-react';

// Protected route guard
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <LoadingState message="Verificando credenciales corporativas..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// SuperAdmin route guard with robust state verification and explicit access-denied UI
const SuperAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { 
    user, 
    firebaseUser, 
    loading, 
    logout, 
    sendSuperAdminVerificationEmail, 
    reloadUserVerificationStatus 
  } = useAuth();
  const { isSuperAdmin, loadingTenant } = useTenant();
  const navigate = useNavigate();
  const [sendingEmail, setSendingEmail] = React.useState(false);
  const [reloading, setReloading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  if (loading || loadingTenant) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <LoadingState message="Verificando autorización de SuperAdministrador..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Validación de SuperAdmin:
  // 1. isSuperAdmin de TenantContext o AuthContext
  // 2. Correo oficial autorizado (novasuperadmin1@gmail.com o comercial@novasuite.com.co)
  // 3. Rol de plataforma SUPERADMIN_GLOBAL
  const isStrictSuperAdmin = Boolean(
    (isSuperAdmin || user.isSuperAdmin) &&
    (user.id === PRIMARY_SUPERADMIN_UID || isSuperAdminEmail(user.email)) &&
    isSuperAdminEmail(user.email) &&
    (user.platformRole === 'SUPERADMIN_GLOBAL' || user.isSuperAdmin)
  );

  if (isStrictSuperAdmin) {
    return <>{children}</>;
  }

  // Caso B: Es la cuenta autorizada de SuperAdmin, pero emailVerified está pendiente en correo password
  const isCanonicalAccount = (user.id === PRIMARY_SUPERADMIN_UID || isSuperAdminEmail(user.email)) && isSuperAdminEmail(user.email);
  if (isCanonicalAccount && !firebaseUser?.emailVerified) {
    const handleSendVerification = async () => {
      setSendingEmail(true);
      setFeedback(null);
      try {
        const res = await sendSuperAdminVerificationEmail();
        setFeedback({ type: 'success', text: res.message });
      } catch (err: any) {
        setFeedback({ type: 'error', text: err?.message || 'Error al enviar correo de verificación.' });
      } finally {
        setSendingEmail(false);
      }
    };

    const handleReload = async () => {
      setReloading(true);
      setFeedback(null);
      try {
        const res = await reloadUserVerificationStatus();
        setFeedback({ type: res.isVerified ? 'success' : 'info', text: res.message });
        if (res.isVerified) {
          window.location.reload();
        }
      } catch (err: any) {
        setFeedback({ type: 'error', text: err?.message || 'Error al recargar estado.' });
      } finally {
        setReloading(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-slate-900 border border-amber-500/30 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/10">
            <Mail className="w-8 h-8" />
          </div>
          <div>
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-2">
              Verificación Requerida
            </span>
            <h2 className="text-xl font-bold text-white">
              Identidad SuperAdmin Pendiente de Confirmación
            </h2>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              La cuenta <strong>{user.email}</strong> está reconocida como SuperAdministrador Principal, pero requiere verificación criptográfica de correo en Firebase Authentication para habilitar la Consola Máster.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-left text-xs space-y-1.5 font-mono text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">UID:</span>
              <span className="text-amber-300 font-bold">{user.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Correo:</span>
              <span>{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estado Auth:</span>
              <span className="text-rose-400 font-bold">emailVerified = false</span>
            </div>
          </div>

          {feedback && (
            <div className={`p-3 rounded-xl text-xs font-medium border ${
              feedback.type === 'success' ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800' :
              feedback.type === 'error' ? 'bg-rose-950/60 text-rose-300 border-rose-800' :
              'bg-blue-950/60 text-blue-300 border-blue-800'
            }`}>
              {feedback.text}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              onClick={handleSendVerification}
              disabled={sendingEmail}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-md shadow-amber-500/20"
            >
              {sendingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              <span>Enviar Correo de Verificación</span>
            </button>
            <button
              onClick={handleReload}
              disabled={reloading}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {reloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>Ya verifiqué mi correo · Recargar Estado</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <button
              onClick={() => navigate('/dashboard', { replace: true })}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ir al Panel de Empresa</span>
            </button>
            <button
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Caso C: Usuario con otra cuenta (p. ej. dhpublicidadgrafica@gmail.com o empresa inquilina)
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto shadow-lg shadow-rose-500/10">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 mb-2">
            Módulo Exclusivo SuperAdmin
          </span>
          <h2 className="text-xl font-bold text-white">
            Consola Central Restringida
          </h2>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            Has iniciado sesión con <strong className="text-slate-200">{user.email}</strong>, que cuenta con rol de <strong className="text-blue-400">Usuario de Empresa</strong>.
          </p>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            La Consola Central está reservada exclusivamente para el SuperAdministrador Global autorizado de la plataforma.
          </p>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-left text-xs space-y-1.5 font-mono text-slate-300">
          <div className="flex justify-between">
            <span className="text-slate-500">Tu cuenta actual:</span>
            <span className="text-slate-300">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Rol asignado:</span>
            <span className="text-blue-400">{user.role || 'COLABORADOR'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Nivel requerido:</span>
            <span className="text-amber-400">SuperAdministrador Global</span>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            onClick={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-blue-600/20"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión e Ingresar como SuperAdmin</span>
          </button>
          <button
            onClick={() => navigate('/dashboard', { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Panel de mi Empresa</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// Module permission route guard
const ModuleRoute: React.FC<{ moduleId: AppModuleId; children: React.ReactNode }> = ({ moduleId, children }) => {
  const { hasAccess, hasModulePermission, currentPlan, isSuperAdmin, loadingTenant } = useTenant();
  if (loadingTenant) return <>{children}</>;

  // 1. Si el plan de la empresa no incluye el módulo, renderizar vista de módulo bloqueado
  if (!isSuperAdmin && !hasAccess(moduleId)) {
    return <LockedModuleView moduleId={moduleId} currentPlan={currentPlan} />;
  }

  // 2. Si el plan lo permite pero el rol del usuario en la empresa no tiene permiso
  if (!hasModulePermission(moduleId)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <TenantProvider>
            <BrandProvider>
              <HashRouter>
                <Routes>
                  {/* Public Authentication & Registration Routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />

                  {/* Workspace Selector */}
                  <Route
                    path="/select-workspace"
                    element={
                      <ProtectedRoute>
                        <SelectWorkspace />
                      </ProtectedRoute>
                    }
                  />

                  {/* 1. PANEL DE EMPRESA (Workspace de cada empresa cliente inquilina) */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <AppLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/projects" element={<ModuleRoute moduleId="projects"><Projects /></ModuleRoute>} />
                    <Route path="/projects/:id" element={<ModuleRoute moduleId="projects"><ProjectDetail /></ModuleRoute>} />
                    <Route path="/sales" element={<ModuleRoute moduleId="sales"><Sales /></ModuleRoute>} />
                    <Route path="/clients" element={<ModuleRoute moduleId="clients"><Clients /></ModuleRoute>} />
                    <Route path="/clients/:id" element={<ModuleRoute moduleId="clients"><ClientDetail /></ModuleRoute>} />
                    <Route path="/invoices" element={<ModuleRoute moduleId="invoices"><Invoices /></ModuleRoute>} />
                    <Route path="/payments" element={<ModuleRoute moduleId="payments"><Payments /></ModuleRoute>} />
                    <Route path="/expenses" element={<ModuleRoute moduleId="expenses"><Expenses /></ModuleRoute>} />
                    <Route path="/monthly-expenses" element={<ModuleRoute moduleId="monthly-expenses"><MonthlyExpenses /></ModuleRoute>} />
                    <Route path="/inventory" element={<ModuleRoute moduleId="inventory"><Inventory /></ModuleRoute>} />
                    <Route path="/balance" element={<ModuleRoute moduleId="balance"><Balance /></ModuleRoute>} />
                    <Route path="/reports" element={<ModuleRoute moduleId="reports"><Reports /></ModuleRoute>} />
                    <Route path="/plans" element={<Plans />} />
                    <Route path="/settings" element={<ModuleRoute moduleId="settings"><Settings /></ModuleRoute>} />
                  </Route>

                  {/* 2. PANEL SUPER ADMIN (Consola exclusiva para administrar la plataforma NOVA) */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute>
                        <SuperAdminRoute>
                          <SuperAdminLayout />
                        </SuperAdminRoute>
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<AdminDashboardView />} />
                    <Route path="dashboard" element={<AdminDashboardView />} />
                    <Route path="companies" element={<AdminCompaniesView />} />
                    <Route path="requests" element={<AdminRequestsView />} />
                    <Route path="plans" element={<AdminPlansView />} />
                    <Route path="subscriptions" element={<AdminSubscriptionsView />} />
                    <Route path="sales" element={<AdminSalesView />} />
                    <Route path="payments" element={<AdminPaymentsView />} />
                    <Route path="portfolio" element={<AdminPortfolioView />} />
                    <Route path="invoices" element={<AdminInvoicesView />} />
                    <Route path="finances" element={<AdminFinancesView />} />
                    <Route path="balance" element={<AdminBalanceView />} />
                    <Route path="users" element={<AdminUsersView />} />
                    <Route path="audit" element={<AdminAuditView />} />
                    <Route path="firestore-audit" element={<SuperAdminFirestoreAudit />} />
                    <Route path="settings" element={<AdminSettingsView />} />
                  </Route>

                  {/* Fallback route */}
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </HashRouter>
            </BrandProvider>
          </TenantProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
