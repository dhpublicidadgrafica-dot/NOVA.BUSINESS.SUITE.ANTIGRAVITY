import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Sparkles, CheckCircle2, ArrowRight, Home, Zap } from 'lucide-react';
import { AppModuleId, PlanId } from '@/src/types';
import { useTenant } from '@/src/context/TenantContext';

interface ModuleConfig {
  name: string;
  minPlan: PlanId;
  minPlanName: string;
  tagline: string;
  description: string;
  highlights: string[];
}

const MODULE_DATA: Record<string, ModuleConfig> = {
  'expenses': {
    name: 'Costos de Proyectos y Margen',
    minPlan: 'plan-business',
    minPlanName: 'NOVA BUSINESS',
    tagline: 'Controla con exactitud cuánto inviertes en cada proyecto y maximiza tu margen.',
    description: 'Desbloquea el registro de materiales, mano de obra, contratistas y suministros directos. Obtén cálculo instantáneo de utilidad bruta y rentabilidad por cada trabajo.',
    highlights: [
      'Seguimiento detallado de costos por categoría',
      'Cálculo en vivo de ganancia neta y margen porcentual',
      'Detección temprana de sobrecostos operativos',
      'Histórico y análisis de compras por proveedor'
    ]
  },
  'monthly-expenses': {
    name: 'Gastos Mensuales Operativos',
    minPlan: 'plan-business',
    minPlanName: 'NOVA BUSINESS',
    tagline: 'Controla tus costos fijos empresariales y no dejes que nada venza sin tu control.',
    description: 'Administra arriendo, servicios públicos, nóminas, licencias de software e internet. Programa plantillas fijas y genera el presupuesto operativo mensual en un solo clic.',
    highlights: [
      'Plantillas inteligentes de gastos fijos recurrentes',
      'Generación automática de cuentas mensuales',
      'Alertas de vencimientos y cuentas por pagar',
      'Comprobantes de pago y métodos de desembolso'
    ]
  },
  'balance': {
    name: 'Balance Financiero y Estado de Resultados',
    minPlan: 'plan-business',
    minPlanName: 'NOVA BUSINESS',
    tagline: 'Ten la radiografía financiera real de tu empresa en un solo panel consolidado.',
    description: 'Consolida ingresos facturados, cobros efectivos en caja, costos directos de obra y gastos operativos del mes. Conoce la Utilidad Neta Real antes de tomar decisiones.',
    highlights: [
      'Estado de Resultados consolidado (P&L)',
      'Margen de rentabilidad neta mensual',
      'Flujo de caja: Facturado vs Recaudado en banco',
      'Comparativa de desempeño mes a mes'
    ]
  },
  'reports': {
    name: 'Centro de Reportes y Análisis Avanzado',
    minPlan: 'plan-enterprise',
    minPlanName: 'NOVA ENTERPRISE',
    tagline: 'Exporta informes ejecutivos, métricas avanzadas y análisis de rentabilidad corporativa.',
    description: 'Genera reportes financieros auditables en PDF y Excel para socios, juntas directivas y entidades contables. Acceso completo a auditoría y métricas de rendimiento.',
    highlights: [
      'Exportación ejecutiva en PDF y CSV para contabilidad',
      'Métricas de clientes más rentables y ticket promedio',
      'Velocidad de cobro y días promedio de cartera',
      'Auditoría y trazabilidad completa de operaciones'
    ]
  }
};

interface LockedModuleScreenProps {
  moduleId: AppModuleId;
}

export const LockedModuleScreen: React.FC<LockedModuleScreenProps> = ({ moduleId }) => {
  const navigate = useNavigate();
  const { currentPlan } = useTenant();

  const info: ModuleConfig = MODULE_DATA[moduleId] || {
    name: 'Módulo Premium',
    minPlan: 'plan-business',
    minPlanName: 'NOVA BUSINESS',
    tagline: 'Esta funcionalidad requiere un plan superior para tu empresa.',
    description: 'Actualiza tu suscripción para habilitar este módulo y potenciar el control administrativo.',
    highlights: [
      'Herramientas avanzadas de gestión',
      'Mayor límite de usuarios en tu equipo',
      'Soporte prioritario y asesoría directa'
    ]
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 animate-in fade-in duration-300">
      {/* Premium Glass Banner Card */}
      <div className="relative rounded-3xl overflow-hidden border border-blue-500/30 bg-gradient-to-br from-[#0A1F44] via-slate-900 to-[#0F2A60] p-8 sm:p-12 text-white shadow-2xl">
        {/* Decorative background aura */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          {/* Header pill */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold tracking-wide uppercase bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              Módulo no disponible en tu plan actual
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-slate-300">
              Plan actual: <strong className="text-white ml-1">{currentPlan?.name || 'Essential'}</strong>
            </span>
          </div>

          {/* Title & Tagline */}
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-3">
            {info.name}
          </h2>
          <p className="text-base sm:text-lg text-blue-200 font-medium mb-6 max-w-2xl">
            {info.tagline}
          </p>

          <p className="text-sm text-slate-300 leading-relaxed mb-8 max-w-2xl">
            {info.description}
          </p>

          {/* Value Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
            {info.highlights.map((item, idx) => (
              <div 
                key={idx}
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm text-slate-200 font-medium">
                  {item}
                </span>
              </div>
            ))}
          </div>

          {/* Call to Actions */}
          <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-white/10">
            <button
              onClick={() => navigate('/plans')}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 text-white font-bold text-sm shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:brightness-110 active:scale-95 transition-all"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              Mejorar a {info.minPlanName}
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-medium text-sm transition-colors"
            >
              <Home className="w-4 h-4" />
              Volver al Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
