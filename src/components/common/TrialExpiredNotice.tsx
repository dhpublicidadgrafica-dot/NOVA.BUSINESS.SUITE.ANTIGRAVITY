import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Lock, 
  Clock, 
  CreditCard, 
  ShieldAlert, 
  MessageCircle, 
  CheckCircle2, 
  ArrowRight,
  Sparkles,
  PhoneCall
} from 'lucide-react';
import { useTenant } from '@/src/context/TenantContext';
import { useAuth } from '@/src/context/AuthContext';

export const TrialExpiredNotice: React.FC = () => {
  const { currentCompany, currentPlan, isSuperAdmin, refreshTenant } = useTenant();
  const { user } = useAuth();
  const navigate = useNavigate();

  const companyName = currentCompany?.name || 'Tu Empresa';

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 text-center space-y-6">
        {/* Icon */}
        <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-sm ring-8 ring-amber-50 dark:ring-amber-950/30">
          <Lock className="w-8 h-8" />
        </div>

        {/* Title & Badge */}
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            <Clock className="w-3.5 h-3.5" />
            Período de Prueba de 15 Días Finalizado
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-3 tracking-tight">
            La prueba gratuita de {companyName} ha concluido
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed max-w-md mx-auto">
            Los 15 días de prueba para tu empresa han finalizado. Tus datos, proyectos, clientes y registros contables están 100% seguros y guardados en tu base de datos principal.
          </p>
        </div>

        {/* Benefits reminder */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 text-left space-y-2.5">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Para reactivar el acceso completo inmediatamente:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Desbloqueo de módulos</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Colaboradores sin límite</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Reportes y auditoría</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Soporte prioritario</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/plans')}
            className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30"
          >
            <CreditCard className="w-4 h-4" />
            <span>Ver Planes y Activar Suscripción</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <a
            href="https://wa.me/573104567890?text=Hola,%20deseo%20activar%20mi%20empresa%20en%20NOVA%20Business%20Control"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-bold transition-all flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Contactar Asesor por WhatsApp</span>
          </a>
        </div>

        {/* SuperAdmin Override Quick Action */}
        {isSuperAdmin && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <span className="text-[11px] text-amber-600 font-bold block mb-1">
              👑 Modo SuperAdmin Activo:
            </span>
            <button
              onClick={() => navigate('/admin')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              Extender días o reactivar en la Consola SuperAdmin →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
