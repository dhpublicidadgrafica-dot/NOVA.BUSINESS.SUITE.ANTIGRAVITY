import React, { useEffect, useState, useMemo } from 'react';
import {
  UserCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  PauseCircle,
  MessageCircle,
  Sparkles,
  Building2,
  AlertTriangle,
  Phone,
  LogIn
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { Company, PlanId } from '@/src/types';
import {
  fetchAllCompanies,
  updateCompanyStatusAndPlan,
  extendCompanyTrial,
  SUPERADMIN_OFFICIAL_COMPANY_ID
} from '@/src/services/saasService';
import {
  buildWhatsAppUrl,
  createPlatformSale,
  getPlanDisplayName,
  getPlanPrice
} from '@/src/services/novaPlatformService';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

type FilterStatus = 'ALL' | 'TRIALING' | 'EXPIRING_SOON' | 'SUSPENDED' | 'ACTIVE';

export const AdminRequestsView: React.FC = () => {
  const { user } = useAuth();
  const { switchCompany, refreshTenant } = useTenant();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<FilterStatus>('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Modal aprobar y activar con plan pago
  const [approvingCompany, setApprovingCompany] = useState<Company | null>(null);
  const [approvePlanId, setApprovePlanId] = useState<PlanId>('plan-business');
  const [approveCadence, setApproveCadence] = useState<'monthly' | 'yearly'>('monthly');
  const [registerAsSale, setRegisterAsSale] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comps, settingsSnap] = await Promise.all([
        fetchAllCompanies(),
        getDocs(collection(db, 'settings')).catch(() => null)
      ]);

      const phoneMap = new Map<string, string>();
      if (settingsSnap && !settingsSnap.empty) {
        settingsSnap.docs.forEach((d) => {
          const data = d.data() as { companyId?: string; whatsapp?: string; phone?: string };
          const contact = (data.whatsapp || data.phone || '').trim();
          if (!contact) return;
          if (data.companyId) phoneMap.set(data.companyId, contact);
          if (d.id.startsWith('settings_')) phoneMap.set(d.id.replace('settings_', ''), contact);
        });
      }

      const clientCompanies = comps
        .filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID)
        .map((c) => ({
          ...c,
          phone: (c.phone || '').trim() || phoneMap.get(c.id) || ''
        }));

      setCompanies(clientCompanies);
    } catch (e) {
      console.error(e);
      addToast('Error al cargar solicitudes de empresas', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getDaysLeft = (comp: Company): number | null => {
    if (!comp.trialEndsAt) return null;
    const diff = new Date(comp.trialEndsAt).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const stats = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let trialing = 0;
    let expiringSoon = 0;
    let recent7d = 0;
    let activePaid = 0;

    companies.forEach((c) => {
      const daysLeft = getDaysLeft(c);
      if (c.status === 'trialing') trialing++;
      if (c.status === 'active') activePaid++;
      if (new Date(c.createdAt).getTime() >= sevenDaysAgo) recent7d++;
      if (c.status !== 'suspended' && daysLeft !== null && daysLeft <= 5) expiringSoon++;
    });

    return { trialing, expiringSoon, recent7d, activePaid };
  }, [companies]);

  const filtered = useMemo(() => {
    return companies.filter((c) => {
      const daysLeft = getDaysLeft(c);
      if (filter === 'TRIALING' && c.status !== 'trialing') return false;
      if (filter === 'ACTIVE' && c.status !== 'active') return false;
      if (filter === 'SUSPENDED' && c.status !== 'suspended') return false;
      if (filter === 'EXPIRING_SOON' && !(c.status !== 'suspended' && daysLeft !== null && daysLeft <= 5)) {
        return false;
      }

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.taxId || '').toLowerCase().includes(q)
      );
    });
  }, [companies, filter, searchTerm]);

  const handleOpenApprove = (comp: Company) => {
    setApprovingCompany(comp);
    setApprovePlanId(comp.planId || 'plan-business');
    setApproveCadence('monthly');
    setRegisterAsSale(true);
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingCompany) return;
    setProcessingId(approvingCompany.id);
    try {
      const amount = getPlanPrice(approvePlanId, approveCadence);
      if (registerAsSale) {
        await createPlatformSale({
          companyId: approvingCompany.id,
          companyName: approvingCompany.name,
          companyEmail: approvingCompany.email,
          companyTaxId: approvingCompany.taxId,
          planId: approvePlanId,
          amountCOP: amount,
          billingCadence: approveCadence,
          saleType: 'new_subscription',
          salesChannel: 'self_service',
          paymentMethod: 'bancolombia',
          activateSubscription: true,
          recordPaymentImmediately: true,
          generateInvoice: true,
          notes: 'Activación aprobada desde Solicitudes y Onboarding',
          actorEmail: user?.email || 'SuperAdmin'
        });
      } else {
        await updateCompanyStatusAndPlan(
          approvingCompany.id,
          'active',
          approvePlanId,
          user?.email || 'SuperAdmin'
        );
      }

      addToast(`Empresa "${approvingCompany.name}" aprobada y activada en ${getPlanDisplayName(approvePlanId)}`, 'success');
      setApprovingCompany(null);
      await loadData();
      await refreshTenant();
    } catch (err: any) {
      addToast('Error al aprobar empresa: ' + (err?.message || ''), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleExtendTrial = async (comp: Company) => {
    setProcessingId(comp.id);
    try {
      await extendCompanyTrial(comp.id, 15, user?.email || 'SuperAdmin');
      addToast(`Se extendió +15 días de prueba a "${comp.name}"`, 'success');
      await loadData();
    } catch (err: any) {
      addToast('Error al extender prueba: ' + (err?.message || ''), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleSuspend = async (comp: Company) => {
    setProcessingId(comp.id);
    const next = comp.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateCompanyStatusAndPlan(comp.id, next, undefined, user?.email || 'SuperAdmin');
      addToast(
        next === 'suspended' ? `Empresa "${comp.name}" suspendida` : `Empresa "${comp.name}" reactivada`,
        'success'
      );
      await loadData();
    } catch (err: any) {
      addToast('Error al cambiar estado: ' + (err?.message || ''), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando cola de solicitudes y onboarding..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Onboarding de Clientes</span>
            <span aria-hidden="true">·</span>
            <span>{companies.length} empresas registradas</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Solicitudes y Aprobación de Empresas
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Supervisa los nuevos registros en prueba gratuita, aprueba activaciones comerciales y realiza acompañamiento directo.
          </p>
        </div>

        <button
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-xs font-bold flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Actualizar</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Nuevas (Últimos 7 días)</span>
            <Sparkles className="w-4 h-4 text-[#1CD3FF]" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">{stats.recent7d}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>En Prueba Gratuita</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-extrabold text-blue-300 font-mono">{stats.trialing}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-amber-500/30">
          <div className="flex items-center justify-between text-xs text-amber-300 mb-1">
            <span>Por Vencer (≤ 5 días)</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-300 font-mono">{stats.expiringSoon}</p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-emerald-500/30">
          <div className="flex items-center justify-between text-xs text-emerald-300 mb-1">
            <span>Empresas Activas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400 font-mono">{stats.activePaid}</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Buscar empresa por nombre, NIT, correo o celular..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0A1D43]/60 border border-slate-800 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#186FFF]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: 'Todas' },
              { id: 'TRIALING', label: 'En Prueba' },
              { id: 'EXPIRING_SOON', label: 'Por Vencer' },
              { id: 'ACTIVE', label: 'Activas' },
              { id: 'SUSPENDED', label: 'Suspendidas' }
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                filter === f.id
                  ? 'bg-[#186FFF] text-white shadow-sm'
                  : 'bg-[#0A1D43]/60 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-3xl bg-[#0A1D43]/50 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#07112B] border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Empresa / NIT</th>
                <th className="py-3.5 px-4">Contacto Admin</th>
                <th className="py-3.5 px-4">Plan Elegido</th>
                <th className="py-3.5 px-4">Estado / Vigencia</th>
                <th className="py-3.5 px-4">Fecha Alta</th>
                <th className="py-3.5 px-4 text-right">Acciones Onboarding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hay empresas que coincidan con este filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const daysLeft = getDaysLeft(c);
                  const waUrl = buildWhatsAppUrl(
                    c.phone,
                    `Hola ${c.name}, te saludamos desde NOVA BUSINESS SUITE 🚀. Vimos tu registro en el plan ${getPlanDisplayName(c.planId)} y queremos apoyarte en la puesta en marcha de tu empresa. ¿Cómo te ha ido con la plataforma?`
                  );

                  return (
                    <tr key={c.id} className="hover:bg-[#186FFF]/5 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-white flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-[#1CD3FF] shrink-0" />
                          <span>{c.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          NIT: {c.taxId || 'Sin NIT'} · {c.city || c.country || 'Colombia'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-white font-medium">{c.email}</div>
                        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-[#1CD3FF]" />
                          <span>{c.phone || 'Sin celular'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-blue-950/70 text-[#1CD3FF] border border-blue-800/50">
                          {c.planId.replace('plan-', '')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              c.status === 'suspended'
                                ? 'bg-rose-950/80 text-rose-300 border border-rose-800/50'
                                : c.status === 'trialing'
                                ? 'bg-blue-950/80 text-blue-300 border border-blue-800/50'
                                : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/50'
                            }`}
                          >
                            {c.status === 'suspended'
                              ? 'Suspendida'
                              : c.status === 'trialing'
                              ? 'En Prueba'
                              : 'Activa'}
                          </span>
                          {daysLeft !== null && (
                            <span
                              className={`text-[10px] font-mono ${
                                daysLeft <= 0
                                  ? 'text-rose-400 font-bold'
                                  : daysLeft <= 5
                                  ? 'text-amber-400 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {daysLeft <= 0 ? 'Vencida' : `Quedan ${daysLeft} días`}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                        {new Date(c.createdAt).toLocaleDateString('es-CO')}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenApprove(c)}
                            disabled={processingId === c.id}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            title="Aprobar y activar suscripción comercial"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Activar</span>
                          </button>

                          <button
                            onClick={() => handleExtendTrial(c)}
                            disabled={processingId === c.id}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[#1CD3FF] hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Extender +15 días de prueba"
                          >
                            <Clock className="w-3.5 h-3.5" />
                          </button>

                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-400 hover:bg-emerald-900/60 transition-colors"
                              title="Enviar bienvenida por WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <button
                            onClick={async () => {
                              await switchCompany(c.id);
                              navigate('/dashboard');
                            }}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[#8F50FF] hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Inspeccionar panel de la empresa"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleToggleSuspend(c)}
                            disabled={processingId === c.id}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-rose-400 hover:bg-rose-950/50 transition-colors cursor-pointer"
                            title={c.status === 'suspended' ? 'Reactivar acceso' : 'Suspender acceso'}
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                          </button>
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

      {/* Modal de Aprobación / Activación Comercial */}
      {approvingCompany && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmApprove}
            className="w-full max-w-md bg-[#07112B] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Activación Comercial de Tenant
              </span>
              <h3 className="text-lg font-bold text-white mt-0.5">{approvingCompany.name}</h3>
              <p className="text-xs text-slate-400">{approvingCompany.email}</p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Plan a Activar</label>
                <select
                  value={approvePlanId}
                  onChange={(e) => setApprovePlanId(e.target.value as PlanId)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold focus:outline-none focus:border-[#186FFF]"
                >
                  <option value="plan-essential">NOVA Essential ($49.900/mes)</option>
                  <option value="plan-business">NOVA Business ($99.900/mes)</option>
                  <option value="plan-enterprise">NOVA Enterprise ($249.900/mes)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Ciclo de Facturación</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setApproveCadence('monthly')}
                    className={`py-2 rounded-xl border font-bold cursor-pointer ${
                      approveCadence === 'monthly'
                        ? 'bg-[#186FFF]/20 border-[#186FFF] text-[#1CD3FF]'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    Mensual (30 días)
                  </button>
                  <button
                    type="button"
                    onClick={() => setApproveCadence('yearly')}
                    className={`py-2 rounded-xl border font-bold cursor-pointer ${
                      approveCadence === 'yearly'
                        ? 'bg-[#186FFF]/20 border-[#186FFF] text-[#1CD3FF]'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    Anual (365 días)
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/80 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={registerAsSale}
                  onChange={(e) => setRegisterAsSale(e.target.checked)}
                  className="mt-0.5 rounded text-[#186FFF]"
                />
                <div>
                  <span className="font-bold text-white block">
                    Registrar automáticamente Venta, Pago y Factura NOVA
                  </span>
                  <span className="text-[11px] text-emerald-400 font-mono">
                    Valor: ${getPlanPrice(approvePlanId, approveCadence).toLocaleString('es-CO')} COP
                  </span>
                </div>
              </label>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setApprovingCompany(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={processingId === approvingCompany.id}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {processingId ? 'Activando...' : 'Confirmar y Activar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
