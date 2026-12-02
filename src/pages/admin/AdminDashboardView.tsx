import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  CreditCard, 
  Layers, 
  Activity, 
  TrendingUp, 
  ShieldCheck, 
  AlertTriangle, 
  ArrowRight,
  Clock,
  Sparkles,
  Users
} from 'lucide-react';
import { Company, Plan, AuditLog, Subscription } from '@/src/types';
import { fetchAllCompanies, fetchPlans, fetchAuditLogs, fetchAllSubscriptions } from '@/src/services/saasService';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminDashboardView: React.FC = () => {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comps, plns, logs, subs] = await Promise.all([
        fetchAllCompanies(),
        fetchPlans(),
        fetchAuditLogs(10),
        fetchAllSubscriptions()
      ]);
      setCompanies(comps);
      setPlans(plns);
      setAuditLogs(logs);
      setSubscriptions(subs);
    } catch (e) {
      console.error('Error loading dashboard data:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando métricas globales de la plataforma..." />
      </div>
    );
  }

  const totalCompanies = companies.length;
  const activeCompanies = companies.filter(c => c.status === 'active').length;
  const trialingCompanies = companies.filter(c => c.status === 'trialing').length;
  const suspendedCompanies = companies.filter(c => c.status === 'suspended').length;

  const estimatedMRR = companies.reduce((acc, c) => {
    if (c.status === 'suspended') return acc;
    const plan = plans.find(p => p.planId === c.planId);
    return acc + (plan?.priceMonthly || 49900);
  }, 0);

  const planEssentialCount = companies.filter(c => c.planId === 'plan-essential').length;
  const planBusinessCount = companies.filter(c => c.planId === 'plan-business').length;
  const planEnterpriseCount = companies.filter(c => c.planId === 'plan-enterprise').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#07112B] via-[#0A1D43] to-[#102A63] border border-[#186FFF]/20 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Consola Central</span>
            <span aria-hidden="true">·</span>
            <span>Entorno Global</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Dashboard Global de la Plataforma
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Monitoreo en tiempo real de empresas suscritas, facturación proyectada (MRR), vigencia de pruebas gratuitas y seguridad de la plataforma.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => navigate('/admin/companies')}
            className="px-4 py-2.5 rounded-xl bg-[#186FFF] hover:bg-[#186FFF]/90 text-white text-xs font-bold transition-all shadow-md shadow-[#186FFF]/30 flex items-center gap-2 cursor-pointer"
          >
            <span>Gestionar Empresas</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Companies */}
        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Empresas Inquilinas</span>
              <Building2 className="w-4 h-4 text-[#1CD3FF]" />
            </div>
            <div className="text-3xl font-extrabold font-mono text-white mt-2 tabular-nums">
              {totalCompanies}
            </div>
          </div>
          <div className="text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/80 flex items-center gap-2">
            <span className="text-emerald-400 font-semibold">{activeCompanies} activas</span>
            <span aria-hidden="true">·</span>
            <span className="text-blue-400">{trialingCompanies} en prueba</span>
            {suspendedCompanies > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-400">{suspendedCompanies} susp.</span>
              </>
            )}
          </div>
        </div>

        {/* Estimated MRR */}
        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Ingresos Mensuales (MRR)</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono text-emerald-400 mt-2 tabular-nums">
              ${estimatedMRR.toLocaleString('es-CO')}
            </div>
          </div>
          <div className="text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/80">
            <span>COP proyectados / mes</span>
          </div>
        </div>

        {/* Plan Breakdown */}
        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Distribución de Planes</span>
              <Layers className="w-4 h-4 text-[#8F50FF]" />
            </div>
            <div className="text-xs space-y-1.5 mt-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Essential:</span>
                <strong className="text-white font-mono tabular-nums">{planEssentialCount}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#1CD3FF] font-semibold">Business:</span>
                <strong className="text-[#1CD3FF] font-mono tabular-nums">{planBusinessCount}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8F50FF] font-semibold">Enterprise:</span>
                <strong className="text-[#8F50FF] font-mono tabular-nums">{planEnterpriseCount}</strong>
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/80">
            <span>{plans.length} planes configurados</span>
          </div>
        </div>

        {/* Security & Multi-tenant status */}
        <div className="p-5 rounded-2xl bg-[#0A1D43]/60 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Seguridad y Aislamiento</span>
              <ShieldCheck className="w-4 h-4 text-[#1CD3FF]" />
            </div>
            <div className="mt-3 text-xs font-semibold text-emerald-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Multi-tenant con companyId</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Reglas de Firestore activas y validación de SuperAdmin estricta.
            </p>
          </div>
          <div className="text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800/80">
            <span>Autenticación Firebase</span>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
          Módulos Administrativos Rápidos
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => navigate('/admin/companies')}
            className="p-5 rounded-2xl bg-[#07112B] hover:bg-[#0A1D43] border border-slate-800 text-left transition-all group cursor-pointer"
          >
            <Building2 className="w-5 h-5 text-[#1CD3FF] mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-sm font-bold text-white">Empresas Registradas</h3>
            <p className="text-xs text-slate-400 mt-1">Suspender, reactivar, extender períodos de prueba y cambiar planes.</p>
          </button>

          <button
            onClick={() => navigate('/admin/plans')}
            className="p-5 rounded-2xl bg-[#07112B] hover:bg-[#0A1D43] border border-slate-800 text-left transition-all group cursor-pointer"
          >
            <Layers className="w-5 h-5 text-[#8F50FF] mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-sm font-bold text-white">Planes Comerciales</h3>
            <p className="text-xs text-slate-400 mt-1">Ajustar tarifas mensuales y anuales, cupos de usuarios y módulos.</p>
          </button>

          <button
            onClick={() => navigate('/admin/subscriptions')}
            className="p-5 rounded-2xl bg-[#07112B] hover:bg-[#0A1D43] border border-slate-800 text-left transition-all group cursor-pointer"
          >
            <CreditCard className="w-5 h-5 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-sm font-bold text-white">Suscripciones</h3>
            <p className="text-xs text-slate-400 mt-1">Monitorear vigencia de licencias y días restantes de prueba.</p>
          </button>

          <button
            onClick={() => navigate('/admin/audit')}
            className="p-5 rounded-2xl bg-[#07112B] hover:bg-[#0A1D43] border border-slate-800 text-left transition-all group cursor-pointer"
          >
            <Activity className="w-5 h-5 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-sm font-bold text-white">Registro de Auditoría</h3>
            <p className="text-xs text-slate-400 mt-1">Historial inmutable de cambios administrativos y de seguridad.</p>
          </button>
        </div>
      </div>

      {/* Recent Audit Events Section */}
      <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Últimos Eventos de Auditoría</h3>
            <p className="text-xs text-slate-400">Actividad reciente registrada en la plataforma</p>
          </div>
          <button
            onClick={() => navigate('/admin/audit')}
            className="text-xs text-[#1CD3FF] hover:underline font-semibold"
          >
            Ver todos
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#07112B] text-slate-400 font-bold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Acción</th>
                <th className="py-3 px-4">Recurso</th>
                <th className="py-3 px-4">Detalles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No se registran eventos recientes en la bitácora.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4 text-slate-400 font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                      {log.actorEmail}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-[#1CD3FF] font-semibold">{log.action}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {log.resource}
                    </td>
                    <td className="py-3 px-4 text-slate-400 truncate max-w-xs">
                      {log.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
