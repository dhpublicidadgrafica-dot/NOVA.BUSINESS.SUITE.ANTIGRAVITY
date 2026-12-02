import React, { useState } from 'react';
import { 
  Link2, 
  Copy, 
  Check, 
  ExternalLink, 
  Share2, 
  Building2, 
  Zap, 
  Database, 
  ShieldCheck, 
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { useToast } from '@/src/context/ToastContext';

export const RegistrationLinksCard: React.FC = () => {
  const { addToast } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ais-pre-majacovzzpazz7s4wlf7s2-285183713851.us-east1.run.app';

  const links = [
    {
      key: 'general',
      title: 'Enlace General de Registro',
      subtitle: 'El cliente ingresa y puede comparar y elegir cualquiera de los 3 planes disponibles.',
      badge: 'Abierto / Todos los Planes',
      badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
      url: `${origin}/register`,
      path: '/register'
    },
    {
      key: 'essential',
      title: 'Registro Directo Plan Essential ($49.900/mes)',
      subtitle: 'Preselecciona el plan básico para gestión operativa, clientes, proyectos y facturación.',
      badge: 'Plan Essential',
      badgeColor: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
      url: `${origin}/register?plan=plan-essential`,
      path: '/register?plan=plan-essential'
    },
    {
      key: 'business',
      title: 'Registro Directo Plan Business ($99.900/mes)',
      subtitle: 'Preselecciona el plan recomendado con control de costos, gastos fijos y balance financiero.',
      badge: 'Plan Business (Recomendado)',
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
      url: `${origin}/register?plan=plan-business`,
      path: '/register?plan=plan-business'
    },
    {
      key: 'enterprise',
      title: 'Registro Directo Plan Enterprise ($249.900/mes)',
      subtitle: 'Preselecciona el plan corporativo completo con centro de reportes y multi-bodegas.',
      badge: 'Plan Enterprise',
      badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
      url: `${origin}/register?plan=plan-enterprise`,
      path: '/register?plan=plan-enterprise'
    }
  ];

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    addToast('Enlace copiado al portapapeles', 'success');
    setTimeout(() => {
      setCopiedKey(null);
    }, 2500);
  };

  return (
    <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-xs">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Enlaces Públicos de Registro para Nuevas Empresas
            </h3>
            <p className="text-xs text-slate-500">
              Comparte estos enlaces con clientes para que creen su cuenta y activen su empresa de inmediato
            </p>
          </div>
        </div>

        <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-800 shrink-0 self-start sm:self-auto">
          15 Días de Prueba Gratis
        </span>
      </div>

      {/* Links List */}
      <div className="space-y-3">
        {links.map((item) => {
          const isCopied = copiedKey === item.key;
          return (
            <div
              key={item.key}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 bg-slate-50/50 dark:bg-slate-800/30 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 group"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </h4>
                </div>
                <p className="text-[11px] text-slate-500">
                  {item.subtitle}
                </p>
                <div className="pt-1">
                  <code className="text-[11px] font-mono text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 break-all inline-block select-all">
                    {item.url}
                  </code>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 self-end md:self-center pt-2 md:pt-0">
                <button
                  type="button"
                  onClick={() => handleCopy(item.url, item.key)}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                    isCopied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                  title="Copiar enlace al portapapeles"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>

                <a
                  href={item.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  title="Abrir enlace en una pestaña nueva"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Database & Module Activation Highlights */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50/70 to-indigo-50/70 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-blue-200 flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          ¿Cómo funciona el guardado y la activación automática?
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              1. Base de Datos Principal
            </span>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              La empresa se guarda en las colecciones de Firestore (<code className="font-mono text-[10px]">companies</code>, <code className="font-mono text-[10px]">users</code>, <code className="font-mono text-[10px]">subscriptions</code> y <code className="font-mono text-[10px]">settings</code>).
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              2. Módulos Activados por Plan
            </span>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Essential habilita 7 módulos, Business desbloquea costos y balance (10 módulos), y Enterprise desbloquea la suite completa.
            </p>
          </div>

          <div className="space-y-1">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
              3. Roles y Aislamiento Seguro
            </span>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              Se crean los roles predeterminados con permisos editables exclusivos para esa empresa, garantizando que sus datos estén totalmente aislados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
