import React, { useState, useEffect } from 'react';
import { CreditCard, Clock, CheckCircle2, AlertTriangle, Search, RefreshCw, Layers, Trash2 } from 'lucide-react';
import { Company, Subscription, Plan } from '@/src/types';
import { fetchAllCompanies, fetchAllSubscriptions, fetchPlans, deleteSubscription } from '@/src/services/saasService';
import { LoadingState } from '@/src/components/common/LoadingState';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';

export const AdminSubscriptionsView: React.FC = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Delete subscription modal
  const [subToDelete, setSubToDelete] = useState<Subscription | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [subs, comps, plns] = await Promise.all([
        fetchAllSubscriptions(),
        fetchAllCompanies(),
        fetchPlans()
      ]);
      setSubscriptions(subs);
      setCompanies(comps);
      setPlans(plns);
    } catch (e) {
      console.error(e);
      addToast('Error al cargar suscripciones', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getCompanyName = (companyId: string) => {
    const comp = companies.find(c => c.id === companyId);
    return comp ? comp.name : companyId;
  };

  const getPlanPrice = (planId: string) => {
    const plan = plans.find(p => p.planId === planId);
    return plan ? plan.priceMonthly : 49900;
  };

  const handleDeleteSubscription = async () => {
    if (!subToDelete) return;
    setIsDeleting(true);
    try {
      await deleteSubscription(subToDelete.id, user?.email || 'SuperAdmin');
      addToast('Suscripción eliminada exitosamente.', 'success');
      setSubToDelete(null);
      await loadData();
    } catch (e: any) {
      addToast('Error al eliminar suscripción: ' + (e?.message || 'Error inesperado'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredSubs = subscriptions.filter(sub => {
    const compName = getCompanyName(sub.companyId).toLowerCase();
    const term = searchTerm.toLowerCase();
    return compName.includes(term) || sub.planId.toLowerCase().includes(term) || sub.status.toLowerCase().includes(term);
  });

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando suscripciones activas..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Control de Licencias</span>
            <span aria-hidden="true">·</span>
            <span>{subscriptions.length} suscripciones</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Suscripciones de la Plataforma NOVA
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Seguimiento de planes activos, períodos de prueba y ciclos de facturación de cada cliente.
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors self-start sm:self-auto cursor-pointer"
          title="Recargar suscripciones"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 bg-[#0A1D43]/60 p-3 rounded-2xl border border-slate-800">
        <Search className="w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar suscripción por empresa, plan o estado..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
        />
      </div>

      {/* Subscriptions Table */}
      <div className="bg-[#0A1D43]/60 rounded-3xl border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#07112B] border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Empresa Inquilina</th>
                <th className="py-3.5 px-4">Plan Asignado</th>
                <th className="py-3.5 px-4">Tarifa Mensual</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4">Proveedor / Modalidad</th>
                <th className="py-3.5 px-4">Fin de Período</th>
                <th className="py-3.5 px-4 text-center">Días Restantes</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No se registran suscripciones con el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                filteredSubs.map((sub) => {
                  const end = new Date(sub.currentPeriodEnd).getTime();
                  const now = Date.now();
                  const daysLeft = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
                  const isExpired = daysLeft <= 0;

                  return (
                    <tr key={sub.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-white">
                        {getCompanyName(sub.companyId)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-blue-950/80 text-blue-300 border border-blue-800/50">
                          {sub.planId.replace('plan-', '')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-emerald-400 tabular-nums">
                        ${getPlanPrice(sub.planId).toLocaleString('es-CO')} COP
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          sub.status === 'active'
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/50'
                            : sub.status === 'trialing'
                            ? 'bg-blue-950/80 text-blue-300 border border-blue-800/50'
                            : 'bg-rose-950/80 text-rose-300 border border-rose-800/50'
                        }`}>
                          {sub.status === 'trialing' ? 'Prueba (15d)' : sub.status === 'active' ? 'Activa' : sub.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-400 capitalize">
                        {sub.provider === 'free_trial' ? 'Prueba Gratuita' : sub.provider === 'wompi' ? 'Pasarela Wompi' : 'Directo / Manual'}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 tabular-nums">
                        {new Date(sub.currentPeriodEnd).toLocaleDateString('es-CO')}
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono tabular-nums font-semibold">
                        {isExpired ? (
                          <span className="text-rose-400">Vencida (0d)</span>
                        ) : (
                          <span className="text-emerald-400">{daysLeft} días</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setSubToDelete(sub)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer"
                          title="Eliminar Suscripción"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Subscription Modal */}
      {subToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#07112B] border border-rose-900/40 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/60 border border-rose-800/50 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white">
                ¿Eliminar Suscripción de Plataforma?
              </h3>
              <p className="text-xs text-rose-400 font-semibold">
                Acción administrativa de SuperAdmin irreversible
              </p>
            </div>

            <div className="bg-[#0A1D43]/60 border border-slate-800 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Empresa Inquilina:</span>
                <span className="font-bold text-white">{getCompanyName(subToDelete.companyId)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ID Suscripción:</span>
                <span className="font-mono text-slate-300">{subToDelete.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Plan:</span>
                <span className="font-bold uppercase text-[#1CD3FF]">{subToDelete.planId.replace('plan-', '')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Estado:</span>
                <span className="font-semibold capitalize text-slate-300">{subToDelete.status}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed text-center">
              Al eliminar esta suscripción se removerá el registro comercial y de licencia de la empresa en la base de datos de NOVA.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSubToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteSubscription}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/30"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, Eliminar Suscripción'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
