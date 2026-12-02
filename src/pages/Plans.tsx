import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  Building2, 
  Crown, 
  ArrowRight, 
  AlertCircle,
  CreditCard,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { useTenant } from '@/src/context/TenantContext';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { PlanId } from '@/src/types';
import { updateCompanyStatusAndPlan } from '@/src/services/saasService';
import { RegistrationLinksCard } from '@/src/components/common/RegistrationLinksCard';

export const Plans: React.FC = () => {
  const { currentPlan, currentCompany, refreshTenant, isSuperAdmin } = useTenant();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [interval, setInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedPlanForUpgrade, setSelectedPlanForUpgrade] = useState<PlanId | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [paymentStep, setPaymentStep] = useState<'details' | 'success'>('details');

  const plans = [
    {
      id: 'plan-essential' as PlanId,
      name: 'NOVA Essential',
      badge: 'Básico Operativo',
      description: 'Gestión comercial y operativa esencial para pequeñas empresas y profesionales independientes.',
      priceMonthly: 49900,
      priceYearly: 499000,
      usersLimit: 'Hasta 2 usuarios incluidos',
      highlighted: false,
      features: [
        'Panel Principal de control operativo',
        'Gestión de Proyectos & Tablero Kanban',
        'Directorio completo de Clientes',
        'Facturación y estados de cobro',
        'Registro de Pagos y Abonos en tiempo real',
        'Configuración e Identidad Visual',
        'Hasta 2 usuarios incluidos',
        'Soporte técnico estándar'
      ],
      notIncluded: [
        'Módulo de Ventas y Cotizaciones comerciales',
        'Inventario Completo (Compras, Proveedores, Kardex)',
        'Gastos Mensuales fijos de la empresa',
        'Costos de Proyectos (Materiales y Mano de obra)',
        'Balances y Estado de Resultados',
        'Centro de Reportes Ejecutivos'
      ]
    },
    {
      id: 'plan-business' as PlanId,
      name: 'NOVA Business',
      badge: 'Más Popular · Recomendado',
      description: 'Control comercial, inventario completo y gastos fijos para empresas en crecimiento.',
      priceMonthly: 99900,
      priceYearly: 999000,
      usersLimit: 'Hasta 5 usuarios incluidos',
      highlighted: true,
      features: [
        'Todo lo incluido en NOVA Essential',
        'Módulo de Ventas y Cotizaciones comerciales',
        'Inventario Completo: compras, proveedores y kardex',
        'Gastos Mensuales Operativos Fijos y plantillas',
        'Alertas automáticas de facturas y costos por vencer',
        'Hasta 5 usuarios incluidos',
        'Soporte prioritario por WhatsApp'
      ],
      notIncluded: [
        'Costos directos de Proyectos y margen real',
        'Balances y Estado de Resultados consolidado',
        'Centro de Reportes Ejecutivos y exportación PDF/Excel'
      ]
    },
    {
      id: 'plan-enterprise' as PlanId,
      name: 'NOVA Enterprise',
      badge: 'Corporativo & Máxima Potencia',
      description: 'Potencia ejecutiva completa, costeo de proyectos, balances financieros y reportes avanzados.',
      priceMonthly: 249900,
      priceYearly: 2499000,
      usersLimit: 'Hasta 10 usuarios incluidos',
      highlighted: false,
      features: [
        'Todo lo incluido en NOVA Business',
        'Costos Directos por Proyecto y margen de utilidad real',
        'Balances Generales Mensuales y Flujo de Caja',
        'Centro de Reportes Ejecutivos y exportación PDF/Excel',
        'Gestión avanzada de Roles y Permisos (RBAC)',
        'Inventario multi-bodega y transferencias entre sedes',
        'Historial de auditoría completo',
        'Hasta 10 usuarios incluidos (ampliable)',
        'Soporte VIP preferencial con asesor dedicado'
      ],
      notIncluded: []
    }
  ];

  const handleSelectPlan = (planId: PlanId) => {
    if (planId === currentPlan?.planId) {
      addToast('Tu empresa ya cuenta con este plan activo', 'info');
      return;
    }
    setSelectedPlanForUpgrade(planId);
    setPaymentStep('details');
  };

  const handleConfirmUpgrade = async () => {
    if (!selectedPlanForUpgrade || !currentCompany) return;
    setIsUpgrading(true);
    try {
      await updateCompanyStatusAndPlan(
        currentCompany.id,
        'active',
        selectedPlanForUpgrade,
        user?.email || 'Administrador'
      );
      await refreshTenant();
      setPaymentStep('success');
      addToast('¡Plan actualizado exitosamente!', 'success');
    } catch (e: any) {
      addToast('Error al procesar la actualización: ' + (e.message || ''), 'error');
    } finally {
      setIsUpgrading(false);
    }
  };

  const selectedPlanData = plans.find(p => p.id === selectedPlanForUpgrade);

  return (
    <div className="space-y-10 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          Suscripciones Empresariales NOVA
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Planes diseñados para la rentabilidad de tu negocio
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Escoge el plan adecuado para el tamaño de tu equipo y el nivel de control financiero que necesitas.
        </p>

        {/* Monthly / Yearly Toggle */}
        <div className="inline-flex items-center p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 mt-4">
          <button
            onClick={() => setInterval('monthly')}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
              interval === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Facturación Mensual
          </button>
          <button
            onClick={() => setInterval('yearly')}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              interval === 'yearly'
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Facturación Anual
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              Ahorra 17%
            </span>
          </button>
        </div>
      </div>

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
        {plans.map((p) => {
          const isCurrent = currentPlan?.planId === p.id;
          const price = interval === 'monthly' ? p.priceMonthly : Math.round(p.priceYearly / 12);

          return (
            <div
              key={p.id}
              className={`relative rounded-3xl flex flex-col justify-between p-8 transition-all duration-200 ${
                p.highlighted
                  ? 'bg-gradient-to-b from-[#0A1F44] to-[#071633] text-white shadow-2xl border-2 border-blue-500 scale-100 lg:-translate-y-2'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white shadow-md'
              }`}
            >
              {/* Highlight ribbon */}
              {p.highlighted && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                  {p.badge}
                </div>
              )}

              <div>
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold">{p.name}</h3>
                    <p className={`text-xs mt-1 ${p.highlighted ? 'text-blue-200' : 'text-slate-500 dark:text-slate-400'}`}>
                      {p.description}
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">
                      Activo
                    </span>
                  )}
                </div>

                {/* Price block */}
                <div className="my-6 pb-6 border-b border-slate-200/20">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight">
                      ${price.toLocaleString('es-CO')}
                    </span>
                    <span className={`text-xs font-medium ${p.highlighted ? 'text-blue-200' : 'text-slate-500'}`}>
                      COP / mes
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 font-medium ${p.highlighted ? 'text-blue-300' : 'text-slate-500 dark:text-slate-400'}`}>
                    {interval === 'yearly' ? `Cobro anual de $${p.priceYearly.toLocaleString('es-CO')} COP` : 'Cobrado mensualmente'}
                  </p>
                  <div className={`mt-2 inline-flex items-center gap-1.5 text-xs font-semibold ${p.highlighted ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{p.usersLimit}</span>
                  </div>
                </div>

                {/* Features list */}
                <div className="space-y-3 mb-8">
                  <p className={`text-xs font-bold uppercase tracking-wider ${p.highlighted ? 'text-blue-200' : 'text-slate-400'}`}>
                    Incluye:
                  </p>
                  {p.features.map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${p.highlighted ? 'text-emerald-400' : 'text-blue-600 dark:text-blue-400'}`} />
                      <span className={p.highlighted ? 'text-slate-100' : 'text-slate-700 dark:text-slate-300'}>
                        {feat}
                      </span>
                    </div>
                  ))}

                  {p.notIncluded.length > 0 && (
                    <div className="pt-3 mt-3 border-t border-slate-200/20 space-y-2">
                      {p.notIncluded.map((feat, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-400/80">
                          <span className="text-slate-400 shrink-0 font-bold">✕</span>
                          <span className="line-through">{feat}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4">
                {isCurrent ? (
                  <button
                    disabled
                    className="w-full py-3 rounded-xl font-bold text-xs uppercase tracking-wider bg-white/10 text-slate-300 cursor-default flex items-center justify-center gap-2 border border-white/10"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Plan Actual de {currentCompany?.name || 'tu empresa'}
                  </button>
                ) : (
                  <button
                    onClick={() => handleSelectPlan(p.id)}
                    className={`w-full py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95 ${
                      p.highlighted
                        ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:brightness-110 shadow-blue-500/30'
                        : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-slate-900/10'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                    Seleccionar {p.name}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Security & Colombia Payment Guarantee Notice */}
      <div className="rounded-2xl p-6 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Pasarela de Pagos Segura para Colombia
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aceptamos PSE (todos los bancos de Colombia), Tarjeta de Crédito, Nequi y Daviplata mediante pasarela certificada Wompi.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Sin contratos de permanencia</span>
        </div>
      </div>

      {/* Public Registration Links (Visible exclusivamente para SuperAdmin) */}
      {isSuperAdmin && <RegistrationLinksCard />}

      {/* Upgrade Confirmation Modal */}
      {selectedPlanForUpgrade && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-200">
            {paymentStep === 'details' ? (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-md">
                    N
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Confirmar actualización de plan
                    </h3>
                    <p className="text-xs text-slate-500">
                      Empresa: <strong>{currentCompany?.name}</strong>
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Nuevo Plan:</span>
                    <strong className="text-slate-900 dark:text-white">{selectedPlanData?.name}</strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Modalidad de facturación:</span>
                    <strong className="text-slate-900 dark:text-white">{interval === 'monthly' ? 'Mensual' : 'Anual'}</strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Límite de integrantes:</span>
                    <strong className="text-slate-900 dark:text-white">{selectedPlanData?.usersLimit}</strong>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Total a pagar:</span>
                    <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
                      ${(interval === 'monthly' ? selectedPlanData?.priceMonthly : selectedPlanData?.priceYearly)?.toLocaleString('es-CO')} COP
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-500 leading-relaxed bg-blue-50 dark:bg-blue-950/40 p-3 rounded-xl border border-blue-200 dark:border-blue-800">
                  <p>
                    ✓ Al confirmar, tu suscripción se actualiza inmediatamente habilitando los nuevos módulos y límites para todos los usuarios de <strong>{currentCompany?.name}</strong>.
                  </p>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlanForUpgrade(null)}
                    disabled={isUpgrading}
                    className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmUpgrade}
                    disabled={isUpgrading}
                    className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2"
                  >
                    {isUpgrading ? 'Procesando...' : 'Confirmar y Activar'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  ¡Suscripción Actualizada con Éxito!
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                  Tu empresa ahora tiene activo el plan <strong>{selectedPlanData?.name}</strong>. Todos los módulos correspondientes ya están desbloqueados.
                </p>
                <button
                  onClick={() => {
                    setSelectedPlanForUpgrade(null);
                    navigate('/dashboard');
                  }}
                  className="mt-4 px-6 py-3 rounded-xl bg-blue-600 text-white font-bold text-xs uppercase tracking-wider hover:bg-blue-700 transition-colors"
                >
                  Ir al Dashboard
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
