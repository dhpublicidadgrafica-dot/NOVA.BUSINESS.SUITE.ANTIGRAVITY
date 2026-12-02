import React, { useState, useEffect } from 'react';
import { Layers, Edit, Check, DollarSign, Users, Shield, RefreshCw, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { Plan } from '@/src/types';
import { fetchPlans, savePlan, syncOfficialPlansToFirestore, getModuleLabelEs } from '@/src/services/saasService';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminPlansView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant } = useTenant();
  const { addToast } = useToast();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  // Edit modal
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planForm, setPlanForm] = useState<{
    priceMonthly: number;
    priceYearly: number;
    maxUsers: number;
  }>({
    priceMonthly: 0,
    priceYearly: 0,
    maxUsers: 0
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const plns = await fetchPlans();
      setPlans(plns);
    } catch (e) {
      console.error(e);
      addToast('Error al cargar planes comerciales', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEdit = (plan: Plan) => {
    setEditingPlan(plan);
    setPlanForm({
      priceMonthly: plan.priceMonthly,
      priceYearly: plan.priceYearly,
      maxUsers: plan.maxUsers
    });
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    setIsSubmitting(true);
    try {
      await savePlan({
        ...editingPlan,
        priceMonthly: Number(planForm.priceMonthly) || editingPlan.priceMonthly,
        priceYearly: Number(planForm.priceYearly) || editingPlan.priceYearly,
        maxUsers: Number(planForm.maxUsers) || editingPlan.maxUsers
      }, user?.email || 'SuperAdmin');

      addToast(`Configuración del plan "${editingPlan.name}" guardada`, 'success');
      setEditingPlan(null);
      await loadData();
      await refreshTenant();
    } catch (e: any) {
      addToast('Error al actualizar plan: ' + e.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSyncOfficialPlans = async () => {
    setIsSyncing(true);
    try {
      const updated = await syncOfficialPlansToFirestore(user?.email || 'SuperAdmin');
      setPlans(updated);
      await refreshTenant();
      addToast('Planes sincronizados con las especificaciones oficiales en Firestore', 'success');
    } catch (e: any) {
      addToast('Error al sincronizar planes: ' + (e?.message || e), 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando configuración de planes..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Tarifas Comerciales</span>
            <span aria-hidden="true">·</span>
            <span>{plans.length} planes activos</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Planes Comerciales de NOVA
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Configuración de precios de suscripción, límites de usuarios y módulos habilitados por nivel.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSyncOfficialPlans}
            disabled={isSyncing}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-60"
            title="Sincronizar especificación oficial de módulos y límites con Firestore"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-400" />
            )}
            <span>Sincronizar Especificación Oficial</span>
          </button>

          <button
            onClick={loadData}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors self-start sm:self-auto cursor-pointer"
            title="Recargar planes"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((p) => (
          <div
            key={p.planId}
            className="rounded-3xl bg-[#0A1D43]/60 border border-slate-800 p-6 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-bold text-base text-white">{p.name}</h3>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#186FFF]/20 text-[#1CD3FF] border border-[#186FFF]/30">
                  {p.planId}
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">{p.description}</p>

              <div className="p-4 rounded-2xl bg-[#07112B] border border-slate-800/80 space-y-2 mb-4 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Precio Mensual:</span>
                  <strong className="text-emerald-400 font-mono text-sm tabular-nums">
                    ${p.priceMonthly.toLocaleString('es-CO')} COP
                  </strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Precio Anual:</span>
                  <strong className="text-slate-300 font-mono tabular-nums">
                    ${p.priceYearly.toLocaleString('es-CO')} COP
                  </strong>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Límite de Usuarios:</span>
                  <strong className="text-white font-mono tabular-nums">{p.maxUsers} usuarios</strong>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Módulos Habilitados:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {p.enabledModules.map((m) => (
                    <span
                      key={m}
                      className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-medium"
                    >
                      {getModuleLabelEs(m)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 mb-4 pt-2 border-t border-slate-800/80">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Beneficios del Plan:
                </span>
                <ul className="space-y-1">
                  {p.features.slice(0, 4).map((f, i) => (
                    <li key={i} className="text-[11px] text-slate-300 flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#1CD3FF] mt-0.5 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              onClick={() => handleOpenEdit(p)}
              className="w-full mt-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-[#1CD3FF]" />
              <span>Editar Tarifas y Límites</span>
            </button>
          </div>
        ))}
      </div>

      {/* Edit Plan Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#07112B] border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white">
              Modificar Tarifas: {editingPlan.name}
            </h3>
            <form onSubmit={handleSavePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Precio Mensual (COP)
                </label>
                <input
                  type="number"
                  required
                  value={planForm.priceMonthly}
                  onChange={(e) => setPlanForm({ ...planForm, priceMonthly: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#0A1D43] text-sm font-mono font-bold text-white outline-none focus:border-[#186FFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Precio Anual (COP)
                </label>
                <input
                  type="number"
                  required
                  value={planForm.priceYearly}
                  onChange={(e) => setPlanForm({ ...planForm, priceYearly: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#0A1D43] text-sm font-mono font-bold text-white outline-none focus:border-[#186FFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Límite Máximo de Usuarios
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="1000"
                  value={planForm.maxUsers}
                  onChange={(e) => setPlanForm({ ...planForm, maxUsers: Number(e.target.value) })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#0A1D43] text-sm font-mono font-bold text-white outline-none focus:border-[#186FFF]"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-[#186FFF] hover:bg-[#186FFF]/90 text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
