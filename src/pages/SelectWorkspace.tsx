import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ArrowRight, ShieldCheck, Plus, Sparkles, CheckCircle2 } from 'lucide-react';
import { useTenant } from '@/src/context/TenantContext';
import { useAuth } from '@/src/context/AuthContext';

export const SelectWorkspace: React.FC = () => {
  const { userCompanies, currentCompany, switchCompany } = useTenant();
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSelect = async (companyId: string) => {
    await switchCompany(companyId);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="w-full max-w-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 z-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-600 text-white font-extrabold text-xl mb-3 shadow-lg shadow-blue-600/30">
            N
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Selecciona tu Espacio de Trabajo
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Usuario activo: <strong>{user?.email}</strong>
          </p>
        </div>

        {/* List of Companies */}
        <div className="space-y-3 mb-6">
          {userCompanies.map((comp) => {
            const isSelected = comp.id === currentCompany?.id;
            return (
              <div
                key={comp.id}
                onClick={() => handleSelect(comp.id)}
                className={`cursor-pointer p-4 rounded-2xl border-2 transition-all flex items-center justify-between group ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                    isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}>
                    {comp.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {comp.name}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      NIT: {comp.taxId || 'N/A'} · Plan: <span className="uppercase font-semibold text-blue-600 dark:text-blue-400">{comp.planId.replace('plan-', '')}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isSelected ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Activo
                    </span>
                  ) : (
                    <span className="text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action: Register another company */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => navigate('/register')}
            className="flex-1 py-3 rounded-xl border border-dashed border-blue-400/60 dark:border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Registrar Nueva Empresa
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
          >
            Continuar al Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
