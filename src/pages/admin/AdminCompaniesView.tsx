import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  Search, 
  Edit, 
  PauseCircle, 
  PlayCircle, 
  Clock, 
  LogIn, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldCheck,
  RefreshCw,
  Plus,
  Trash2,
  Share2,
  Phone
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { Company, Plan, PlanId, CompanyStatus } from '@/src/types';
import { 
  fetchAllCompanies, 
  fetchPlans, 
  updateCompanyStatusAndPlan, 
  extendCompanyTrial,
  deleteCompany,
  SUPERADMIN_OFFICIAL_COMPANY_ID
} from '@/src/services/saasService';
import { LoadingState } from '@/src/components/common/LoadingState';
import { RegistrationLinksCard } from '@/src/components/common/RegistrationLinksCard';

export const AdminCompaniesView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant, switchCompany } = useTenant();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Plan change modal
  const [companyForPlan, setCompanyForPlan] = useState<Company | null>(null);
  const [newPlanSelection, setNewPlanSelection] = useState<PlanId>('plan-business');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Company delete modal
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Registration links view
  const [showLinks, setShowLinks] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comps, plns, settingsSnap] = await Promise.all([
        fetchAllCompanies(),
        fetchPlans(),
        getDocs(collection(db, 'settings')).catch(() => null)
      ]);

      // Mapear celulares registrados en /settings (whatsapp o phone) como respaldo si companies.phone estaba vacío
      const phoneByCompanyId = new Map<string, string>();
      if (settingsSnap && !settingsSnap.empty) {
        settingsSnap.docs.forEach((d) => {
          const data = d.data() as { companyId?: string; whatsapp?: string; phone?: string };
          const contactPhone = (data.whatsapp || data.phone || '').trim();
          if (!contactPhone) return;
          if (data.companyId) {
            phoneByCompanyId.set(data.companyId, contactPhone);
          }
          if (d.id.startsWith('settings_')) {
            phoneByCompanyId.set(d.id.replace('settings_', ''), contactPhone);
          }
        });
      }

      const enrichedCompanies = comps.map((c) => {
        const resolvedPhone = (c.phone || '').trim() || phoneByCompanyId.get(c.id) || '';
        return resolvedPhone ? { ...c, phone: resolvedPhone } : c;
      });

      setCompanies(enrichedCompanies);
      setPlans(plns);
    } catch (e) {
      console.error(e);
      addToast('Error al cargar empresas', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredCompanies = companies.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.phone || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.taxId || '').includes(searchTerm) ||
    (c.city || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggleCompanyStatus = async (comp: Company) => {
    const nextStatus: CompanyStatus = comp.status === 'active' ? 'suspended' : 'active';
    try {
      await updateCompanyStatusAndPlan(comp.id, nextStatus, undefined, user?.email || 'SuperAdmin');
      addToast(`Empresa "${comp.name}" marcada como ${nextStatus.toUpperCase()}`, 'success');
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al modificar estado: ' + e.message, 'error');
    }
  };

  const handleChangeCompanyPlan = async () => {
    if (!companyForPlan) return;
    setIsSubmitting(true);
    try {
      await updateCompanyStatusAndPlan(companyForPlan.id, undefined, newPlanSelection, user?.email || 'SuperAdmin');
      addToast(`Plan de "${companyForPlan.name}" actualizado a ${newPlanSelection}`, 'success');
      setCompanyForPlan(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al actualizar plan: ' + e.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExtendTrial = async (comp: Company, days: number = 15) => {
    try {
      await extendCompanyTrial(comp.id, days, user?.email || 'SuperAdmin');
      addToast(`Período de prueba de "${comp.name}" extendido por +${days} días`, 'success');
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al extender prueba: ' + e.message, 'error');
    }
  };

  const handleSwitchToCompany = async (comp: Company) => {
    try {
      await switchCompany(comp.id);
      addToast(`Accediendo al espacio de "${comp.name}"`, 'success');
      navigate('/dashboard');
    } catch (e: any) {
      addToast('Error al ingresar a la empresa: ' + e.message, 'error');
    }
  };

  const handleDeleteCompany = async () => {
    if (!companyToDelete) return;
    setIsDeleting(true);
    try {
      await deleteCompany(companyToDelete.id, user?.email || 'SuperAdmin');
      addToast(`Empresa "${companyToDelete.name}" eliminada exitosamente.`, 'success');
      setCompanyToDelete(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al eliminar empresa: ' + (e?.message || 'Error inesperado'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando directorio de empresas clientes..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Directorio de Inquilinos</span>
            <span aria-hidden="true">·</span>
            <span>{companies.length} empresas</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Empresas Registradas en NOVA
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Supervisión, activación, prórrogas de prueba y asignación de planes comerciales.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowLinks(!showLinks)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#186FFF]/15 hover:bg-[#186FFF]/25 text-[#1CD3FF] border border-[#186FFF]/30 text-xs font-bold transition-all cursor-pointer"
            title="Ver enlaces de registro para clientes"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{showLinks ? 'Ocultar Links' : 'Links de Registro'}</span>
          </button>

          <button
            onClick={loadData}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Recargar listado"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional Registration Links for SuperAdmin */}
      {showLinks && (
        <div className="bg-[#0A1D43]/40 border border-[#186FFF]/20 rounded-3xl p-4 animate-in fade-in duration-200">
          <RegistrationLinksCard />
        </div>
      )}

      {/* Search Input */}
      <div className="flex items-center gap-3 bg-[#0A1D43]/60 p-3 rounded-2xl border border-slate-800">
        <Search className="w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar empresa por razón social, NIT, correo del administrador o ciudad..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
        />
      </div>

      {/* Table Card */}
      <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#07112B] border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Empresa / Razón Social</th>
                <th className="py-3.5 px-4">Contacto Administrador</th>
                <th className="py-3.5 px-4">Plan Actual</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4">Vigencia / Prueba</th>
                <th className="py-3.5 px-4">Fecha Registro</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No se encontraron empresas con el criterio de búsqueda.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((c) => {
                  const trialEnd = c.trialEndsAt ? new Date(c.trialEndsAt).getTime() : null;
                  const now = Date.now();
                  const daysLeft = trialEnd ? Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24)) : null;
                  const isExpired = daysLeft !== null && daysLeft <= 0;

                  return (
                    <tr key={c.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-white text-sm">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          NIT: {c.taxId || 'N/A'} · {c.city || c.country}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-white">
                          {c.email}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 font-mono">
                          <Phone className="w-3 h-3 text-[#1CD3FF] shrink-0" />
                          <span>{c.phone || 'Sin celular registrado'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          c.planId === 'plan-enterprise'
                            ? 'bg-purple-950/80 text-purple-300 border border-purple-800/50'
                            : c.planId === 'plan-business'
                            ? 'bg-blue-950/80 text-blue-300 border border-blue-800/50'
                            : 'bg-slate-900 text-slate-300 border border-slate-800'
                        }`}>
                          {c.planId.replace('plan-', '')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          c.status === 'suspended' || isExpired
                            ? 'bg-rose-950/80 text-rose-300 border border-rose-800/50'
                            : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/50'
                        }`}>
                          {c.status === 'suspended' ? 'Suspendida' : isExpired ? 'Vencida' : 'Activa'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {c.status === 'suspended' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Bloqueada
                          </span>
                        ) : daysLeft !== null ? (
                          daysLeft <= 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800/60 font-mono tabular-nums">
                              <Clock className="w-3 h-3 text-amber-400" />
                              Prueba vencida
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-800/60 font-mono tabular-nums">
                              <Clock className="w-3 h-3 text-[#1CD3FF]" />
                              Quedan {daysLeft} {daysLeft === 1 ? 'día' : 'días'}
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Plan permanente
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-400 text-[11px] font-mono tabular-nums">
                        {new Date(c.createdAt).toLocaleDateString('es-CO')}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Extend trial */}
                          <button
                            onClick={() => handleExtendTrial(c, 15)}
                            className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-950/40 transition-colors cursor-pointer"
                            title="Extender Prueba +15 Días"
                          >
                            <Clock className="w-4 h-4" />
                          </button>

                          {/* Change Plan */}
                          <button
                            onClick={() => {
                              setCompanyForPlan(c);
                              setNewPlanSelection(c.planId);
                            }}
                            className="p-1.5 rounded-lg text-[#1CD3FF] hover:bg-[#186FFF]/20 transition-colors cursor-pointer"
                            title="Cambiar Plan y Módulos"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {/* Suspend or activate */}
                          <button
                            onClick={() => handleToggleCompanyStatus(c)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              c.status === 'active' && !isExpired
                                ? 'text-rose-400 hover:bg-rose-950/40'
                                : 'text-emerald-400 hover:bg-emerald-950/40'
                            }`}
                            title={c.status === 'active' && !isExpired ? 'Suspender Empresa' : 'Reactivar Empresa'}
                          >
                            {c.status === 'active' && !isExpired ? (
                              <PauseCircle className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4" />
                            )}
                          </button>

                          {/* Switch workspace */}
                          <button
                            onClick={() => handleSwitchToCompany(c)}
                            className="p-1.5 rounded-lg text-[#8F50FF] hover:bg-[#8F50FF]/20 transition-colors cursor-pointer"
                            title="Entrar al panel de esta empresa"
                          >
                            <LogIn className="w-4 h-4" />
                          </button>

                          {/* Delete company (protegida para cuenta corporativa oficial NOVA SUITE) */}
                          {c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID && (
                            <button
                              onClick={() => setCompanyToDelete(c)}
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer"
                              title="Eliminar Empresa y Suscripción Permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Plan Modal */}
      {companyForPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#07112B] border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">
              Cambiar Plan Comercial
            </h3>
            <p className="text-xs text-slate-400">
              Empresa seleccionada: <strong className="text-white">{companyForPlan.name}</strong>
            </p>

            <div className="space-y-2 pt-2">
              <label className="block text-xs font-bold text-slate-300">
                Seleccionar Plan Asignado
              </label>
              <select
                value={newPlanSelection}
                onChange={(e) => setNewPlanSelection(e.target.value as PlanId)}
                className="w-full p-3 rounded-xl border border-slate-700 bg-[#0A1D43] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              >
                {plans.map((p) => (
                  <option key={p.planId} value={p.planId}>
                    {p.name} ({p.maxUsers} usuarios - ${p.priceMonthly.toLocaleString('es-CO')} COP/mes)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={() => setCompanyForPlan(null)}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleChangeCompanyPlan}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-[#186FFF] hover:bg-[#186FFF]/90 text-white text-xs font-bold transition-all cursor-pointer"
              >
                {isSubmitting ? 'Guardando...' : 'Confirmar Plan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Company Confirmation Modal */}
      {companyToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#07112B] border border-rose-900/40 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/60 border border-rose-800/50 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white">
                ¿Eliminar Empresa Inquilina?
              </h3>
              <p className="text-xs text-rose-400 font-semibold">
                Acción administrativa de SuperAdmin irreversible
              </p>
            </div>

            <div className="bg-[#0A1D43]/60 border border-slate-800 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Razón Social:</span>
                <span className="font-bold text-white">{companyToDelete.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">NIT / Identificación:</span>
                <span className="font-mono text-slate-300">{companyToDelete.taxId || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Admin Email:</span>
                <span className="text-slate-300">{companyToDelete.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Plan actual:</span>
                <span className="font-bold uppercase text-[#1CD3FF]">{companyToDelete.planId.replace('plan-', '')}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed text-center">
              Al confirmar, se eliminará permanentemente la empresa de Firestore, su suscripción asignada, sus membresías de acceso y la configuración asociada en toda la plataforma NOVA.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCompanyToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteCompany}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/30"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, Eliminar Empresa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
