import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  Users, 
  CreditCard, 
  ShieldAlert, 
  ShieldCheck, 
  TrendingUp, 
  Activity, 
  Search, 
  Edit, 
  PauseCircle, 
  PlayCircle, 
  CheckCircle2, 
  Sparkles, 
  FileText, 
  ArrowLeft,
  DollarSign,
  Layers,
  Settings as SettingsIcon,
  Crown,
  Clock,
  LogIn,
  AlertTriangle,
  Plus,
  Trash2
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { 
  Company, 
  Plan, 
  PlanId, 
  CompanyStatus, 
  AuditLog 
} from '@/src/types';
import { 
  fetchAllCompanies, 
  fetchPlans, 
  savePlan, 
  updateCompanyStatusAndPlan, 
  fetchAuditLogs,
  extendCompanyTrial,
  getModuleLabelEs,
  deleteCompany
} from '@/src/services/saasService';

export const SuperAdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const { isSuperAdmin, refreshTenant, switchCompany } = useTenant();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'kpis' | 'companies' | 'plans' | 'audit'>('kpis');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Actions
  const [searchTerm, setSearchTerm] = useState('');
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planForm, setPlanForm] = useState<{ priceMonthly: number; priceYearly: number; maxUsers: number }>({
    priceMonthly: 0,
    priceYearly: 0,
    maxUsers: 0
  });

  const [companyForAction, setCompanyForAction] = useState<Company | null>(null);
  const [actionType, setActionType] = useState<'status' | 'plan' | null>(null);
  const [newPlanSelection, setNewPlanSelection] = useState<PlanId>('plan-business');

  // Company delete modal
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [isDeletingCompany, setIsDeletingCompany] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comps, plns, logs] = await Promise.all([
        fetchAllCompanies(),
        fetchPlans(),
        fetchAuditLogs(50)
      ]);
      setCompanies(comps);
      setPlans(plns);
      setAuditLogs(logs);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // If user is not superadmin, block access
  if (!isSuperAdmin) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Acceso Restringido · SuperAdministrador
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Esta consola está reservada exclusivamente para la administración central de la plataforma NOVA BUSINESS SUITE ({user?.email}).
        </p>
        <button
          onClick={() => navigate('/dashboard')}
          className="mt-4 px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase"
        >
          Volver a mi Empresa
        </button>
      </div>
    );
  }

  // Calculate KPIs
  const totalCompanies = companies.length;
  const activeCompanies = companies.filter(c => c.status === 'active').length;
  const suspendedCompanies = companies.filter(c => c.status === 'suspended').length;
  
  // Estimated MRR: sum of each active company's plan price
  const estimatedMRR = companies.reduce((acc, c) => {
    if (c.status === 'suspended') return acc;
    const plan = plans.find(p => p.planId === c.planId);
    return acc + (plan?.priceMonthly || 49900);
  }, 0);

  const planEssentialCount = companies.filter(c => c.planId === 'plan-essential').length;
  const planBusinessCount = companies.filter(c => c.planId === 'plan-business').length;
  const planEnterpriseCount = companies.filter(c => c.planId === 'plan-enterprise').length;

  const filteredCompanies = companies.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.taxId || '').includes(searchTerm)
  );

  const handleToggleCompanyStatus = async (comp: Company) => {
    const nextStatus: CompanyStatus = comp.status === 'active' ? 'suspended' : 'active';
    try {
      await updateCompanyStatusAndPlan(comp.id, nextStatus, undefined, user?.email || 'SuperAdmin');
      addToast(`Empresa ${comp.name} marcada como ${nextStatus.toUpperCase()}`, 'success');
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al modificar estado: ' + e.message, 'error');
    }
  };

  const handleChangeCompanyPlan = async () => {
    if (!companyForAction) return;
    try {
      await updateCompanyStatusAndPlan(companyForAction.id, undefined, newPlanSelection, user?.email || 'SuperAdmin');
      addToast(`Plan de ${companyForAction.name} actualizado a ${newPlanSelection}`, 'success');
      setCompanyForAction(null);
      setActionType(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al actualizar plan: ' + e.message, 'error');
    }
  };

  const handleExtendTrial = async (comp: Company, days: number = 15) => {
    try {
      await extendCompanyTrial(comp.id, days, user?.email || 'SuperAdmin');
      addToast(`Período de prueba de ${comp.name} extendido por +${days} días`, 'success');
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al extender prueba: ' + e.message, 'error');
    }
  };

  const handleSwitchToCompany = async (comp: Company) => {
    try {
      await switchCompany(comp.id);
      addToast(`Accediendo al espacio de ${comp.name}`, 'success');
      navigate('/dashboard');
    } catch (e: any) {
      addToast('Error al ingresar a la empresa: ' + e.message, 'error');
    }
  };

  const handleSavePlanSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    try {
      await savePlan({
        ...editingPlan,
        priceMonthly: Number(planForm.priceMonthly) || editingPlan.priceMonthly,
        priceYearly: Number(planForm.priceYearly) || editingPlan.priceYearly,
        maxUsers: Number(planForm.maxUsers) || editingPlan.maxUsers
      }, user?.email || 'SuperAdmin');

      addToast(`Configuración del plan ${editingPlan.name} guardada`, 'success');
      setEditingPlan(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al guardar plan: ' + e.message, 'error');
    }
  };

  const handleDeleteCompany = async () => {
    if (!companyToDelete) return;
    setIsDeletingCompany(true);
    try {
      await deleteCompany(companyToDelete.id, user?.email || 'SuperAdmin');
      addToast(`Empresa "${companyToDelete.name}" eliminada exitosamente.`, 'success');
      setCompanyToDelete(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al eliminar empresa: ' + (e?.message || 'Error inesperado'), 'error');
    } finally {
      setIsDeletingCompany(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-[#0A1F44] via-slate-900 to-[#102A63] text-white shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 mb-2">
            <Crown className="w-3.5 h-3.5" />
            Consola Máster SuperAdmin
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Administración Global NOVA
          </h1>
          <p className="text-xs text-blue-200 mt-1">
            Control de empresas inquilinas (tenants), precios comerciales, suscripciones y bitácora de auditoría.
          </p>
        </div>

        <button
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors flex items-center gap-2 shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a mi Empresa
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-2 sm:gap-6 overflow-x-auto">
        {[
          { id: 'kpis', label: 'Resumen & Métricas', icon: TrendingUp },
          { id: 'companies', label: `Empresas (${totalCompanies})`, icon: Building2 },
          { id: 'plans', label: 'Precios & Planes', icon: Layers },
          { id: 'audit', label: 'Auditoría Global', icon: Activity }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-3 pt-1 px-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RESUMEN & KPIS */}
      {activeTab === 'kpis' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Empresas
              </span>
              <div className="text-3xl font-extrabold font-mono text-slate-900 dark:text-white mt-2">
                {totalCompanies}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-2 flex items-center gap-1">
                <span>{activeCompanies} activas</span> · <span className="text-rose-500">{suspendedCompanies} suspendidas</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Ingresos Recurrentes (MRR)
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-blue-600 dark:text-blue-400 mt-2">
                ${estimatedMRR.toLocaleString('es-CO')}
              </div>
              <span className="text-xs text-slate-500 mt-2 block">
                COP mensuales proyectados
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Distribución por Plan
              </span>
              <div className="text-xs space-y-1.5 mt-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Essential:</span>
                  <strong className="text-slate-900 dark:text-white font-mono">{planEssentialCount}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-500 font-semibold">Business:</span>
                  <strong className="text-blue-600 font-mono">{planBusinessCount}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-indigo-500 font-semibold">Enterprise:</span>
                  <strong className="text-indigo-600 font-mono">{planEnterpriseCount}</strong>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Estado Plataforma
              </span>
              <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                SaaS Multi-tenant Operativo
              </div>
              <span className="text-[11px] text-slate-400 mt-2 block">
                Aislamiento de colecciones activo
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GESTION DE EMPRESAS */}
      {activeTab === 'companies' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Search bar */}
          <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Search className="w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por nombre de empresa, NIT o correo del administrador..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 dark:text-white outline-none"
            />
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Empresa / Razón Social</th>
                    <th className="py-3.5 px-4">Contacto Admin</th>
                    <th className="py-3.5 px-4">Plan Actual</th>
                    <th className="py-3.5 px-4">Estado</th>
                    <th className="py-3.5 px-4">Prueba (15 Días)</th>
                    <th className="py-3.5 px-4">Registro</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {filteredCompanies.map((c) => {
                    const trialEnd = c.trialEndsAt ? new Date(c.trialEndsAt).getTime() : null;
                    const now = Date.now();
                    const daysLeft = trialEnd ? Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24)) : null;
                    const isExpired = daysLeft !== null && daysLeft <= 0;

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white text-sm">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            NIT: {c.taxId || 'N/A'} · {c.city || c.country}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900 dark:text-white">
                            {c.email}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.phone || 'Sin teléfono'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            c.planId === 'plan-enterprise'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                              : c.planId === 'plan-business'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}>
                            {c.planId.replace('plan-', '')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            c.status === 'suspended' || isExpired
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                          }`}>
                            {c.status === 'suspended' ? 'Suspendida' : isExpired ? 'Inactiva (Vencida)' : 'Activa'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {c.status === 'suspended' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Desactivada
                            </span>
                          ) : daysLeft !== null ? (
                            daysLeft <= 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400 border border-amber-300">
                                <Clock className="w-3 h-3 text-amber-600" />
                                Vencida (0d)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                <Clock className="w-3 h-3" />
                                Quedan {daysLeft} {daysLeft === 1 ? 'día' : 'días'}
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Suscripción Pagada
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                          {new Date(c.createdAt).toLocaleDateString('es-CO')}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Extend 15 days button */}
                            <button
                              onClick={() => handleExtendTrial(c, 15)}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                              title="Extender Prueba +15 Días"
                            >
                              <Clock className="w-4 h-4" />
                            </button>
                            {/* Change Plan button */}
                            <button
                              onClick={() => {
                                setCompanyForAction(c);
                                setNewPlanSelection(c.planId);
                                setActionType('plan');
                              }}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                              title="Cambiar Plan (Activar/Desactivar Módulos)"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            {/* Suspend or activate button */}
                            <button
                              onClick={() => handleToggleCompanyStatus(c)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                c.status === 'active' && !isExpired
                                  ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                  : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                              title={c.status === 'active' && !isExpired ? 'Suspender Empresa' : 'Reactivar Empresa'}
                            >
                              {c.status === 'active' && !isExpired ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                            </button>
                            {/* Switch workspace to enter this company */}
                            <button
                              onClick={() => handleSwitchToCompany(c)}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Ingresar al espacio de esta empresa"
                            >
                              <LogIn className="w-4 h-4 text-indigo-500" />
                            </button>

                            {/* Delete company */}
                            <button
                              onClick={() => setCompanyToDelete(c)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Eliminar Empresa y Suscripción Permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GESTION DE PLANES Y PRECIOS */}
      {activeTab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-200">
          {plans.map((p) => (
            <div key={p.planId} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-3">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{p.name}</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {p.planId}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-4">{p.description}</p>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-2 mb-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Precio Mensual:</span>
                    <strong className="text-blue-600 dark:text-blue-400 font-mono">
                      ${p.priceMonthly.toLocaleString('es-CO')} COP
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Precio Anual:</span>
                    <strong className="text-slate-700 dark:text-slate-300 font-mono">
                      ${p.priceYearly.toLocaleString('es-CO')} COP
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Límite de Usuarios:</span>
                    <strong className="text-slate-900 dark:text-white font-mono">{p.maxUsers} usuarios</strong>
                  </div>
                </div>

                <div className="space-y-1 mb-4">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Módulos habilitados:</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {p.enabledModules.map(getModuleLabelEs).join(', ')}
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setEditingPlan(p);
                  setPlanForm({
                    priceMonthly: p.priceMonthly,
                    priceYearly: p.priceYearly,
                    maxUsers: p.maxUsers
                  });
                }}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
              >
                <Edit className="w-3.5 h-3.5" />
                Editar Precio y Límites
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: AUDITORIA GLOBAL */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm animate-in fade-in duration-200">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Bitácora de Auditoría Administrativa
              </h3>
              <p className="text-xs text-slate-500">
                Registro inmutable de cambios de planes, altas de empresas, suspensiones e invitaciones.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Fecha y Hora</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Acción</th>
                  <th className="py-3 px-4">Recurso</th>
                  <th className="py-3 px-4">Detalles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                      {new Date(log.createdAt).toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {log.actorEmail}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {log.resource}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Plan Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Modificar Tarifas: {editingPlan.name}
            </h3>
            <form onSubmit={handleSavePlanSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Precio Mensual (COP)
                </label>
                <input
                  type="number"
                  required
                  value={planForm.priceMonthly}
                  onChange={(e) => setPlanForm({ ...planForm, priceMonthly: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Precio Anual (COP)
                </label>
                <input
                  type="number"
                  required
                  value={planForm.priceYearly}
                  onChange={(e) => setPlanForm({ ...planForm, priceYearly: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Límite Máximo de Usuarios
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="1000"
                  value={planForm.maxUsers}
                  onChange={(e) => setPlanForm({ ...planForm, maxUsers: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono font-bold"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Company Plan Modal */}
      {actionType === 'plan' && companyForAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Cambiar Plan Comercial
            </h3>
            <p className="text-xs text-slate-500">
              Empresa: <strong>{companyForAction.name}</strong>
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Seleccionar Nuevo Plan
              </label>
              <select
                value={newPlanSelection}
                onChange={(e) => setNewPlanSelection(e.target.value as PlanId)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
              >
                <option value="plan-essential">NOVA Essential (2 usuarios - $49.900)</option>
                <option value="plan-business">NOVA Business (5 usuarios - $99.900)</option>
                <option value="plan-enterprise">NOVA Enterprise (10 usuarios - $249.900)</option>
              </select>
            </div>

            <div className="flex gap-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setCompanyForAction(null);
                  setActionType(null);
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleChangeCompanyPlan}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Actualizar Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Company Confirmation Modal */}
      {companyToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ¿Eliminar Empresa Inquilina?
              </h3>
              <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                Acción administrativa de SuperAdmin irreversible
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Razón Social:</span>
                <span className="font-bold text-slate-900 dark:text-white">{companyToDelete.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NIT / Identificación:</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{companyToDelete.taxId || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Admin Email:</span>
                <span className="text-slate-700 dark:text-slate-300">{companyToDelete.email}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed text-center">
              Al confirmar, se eliminará permanentemente la empresa de Firestore, su suscripción asignada, sus membresías de acceso y la configuración asociada en toda la plataforma NOVA.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCompanyToDelete(null)}
                disabled={isDeletingCompany}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteCompany}
                disabled={isDeletingCompany}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/30"
              >
                {isDeletingCompany ? 'Eliminando...' : 'Sí, Eliminar Empresa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
