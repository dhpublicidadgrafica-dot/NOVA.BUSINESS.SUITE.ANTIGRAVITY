import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Lock, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  ShieldCheck, 
  Crown, 
  Coins, 
  CalendarClock, 
  Scale, 
  BarChart3, 
  Settings2,
  CheckCircle2,
  ShoppingBag,
  Boxes
} from 'lucide-react';
import { AppModuleId, Plan } from '@/src/types';

interface LockedModuleViewProps {
  moduleId: AppModuleId;
  currentPlan: Plan | null;
}

interface ModuleInfo {
  title: string;
  category: string;
  requiredPlanName: string;
  requiredPlanBadge: string;
  icon: React.ElementType;
  description: string;
  features: string[];
}

const MODULE_DATA: Partial<Record<AppModuleId, ModuleInfo>> = {
  sales: {
    title: 'Módulo de Ventas & Cotizaciones',
    category: 'Gestión Comercial',
    requiredPlanName: 'NOVA Business',
    requiredPlanBadge: 'Plan Business o Superior',
    icon: ShoppingBag,
    description: 'Gestiona cotizaciones, pipeline de ventas, oportunidades comerciales y cierre de tratos para acelerar el crecimiento de tu empresa.',
    features: [
      'Creación y seguimiento de cotizaciones comerciales',
      'Embudo de ventas por etapas y probabilidad de cierre',
      'Conversión automática de cotizaciones aprobadas a proyectos',
      'Histórico de propuestas comerciales por cliente'
    ]
  },
  inventory: {
    title: 'Inventario Completo & Kardex',
    category: 'Logística & Suministros',
    requiredPlanName: 'NOVA Business',
    requiredPlanBadge: 'Plan Business o Superior',
    icon: Boxes,
    description: 'Catálogo de productos, órdenes de compra, directorio de proveedores, movimientos de kardex y control de stock en tiempo real.',
    features: [
      'Catálogo ilimitado de productos y control de existencias',
      'Gestión de órdenes de compra y proveedores',
      'Kardex de entradas, salidas y ajustes auditados',
      'Alertas automáticas de existencias mínimas'
    ]
  },
  'monthly-expenses': {
    title: 'Gastos Mensuales Fijos',
    category: 'Finanzas Operativas',
    requiredPlanName: 'NOVA Business',
    requiredPlanBadge: 'Plan Business o Superior',
    icon: CalendarClock,
    description: 'Administra los costos fijos recurrentes de tu empresa (arriendos, servicios, nómina base, suscripciones) con plantillas mensuales y alertas de vencimiento.',
    features: [
      'Plantillas de gastos fijos recurrentes mes a mes',
      'Control de fechas de corte y vencimientos de pago',
      'Registro de comprobantes y abonos a gastos fijos',
      'Histórico de costos operativos mensuales'
    ]
  },
  expenses: {
    title: 'Costos Directos de Proyectos',
    category: 'Rentabilidad & Márgenes',
    requiredPlanName: 'NOVA Enterprise',
    requiredPlanBadge: 'Exclusivo Plan Enterprise',
    icon: Coins,
    description: 'Registra y controla los costos reales de materiales, subcontratos y mano de obra imputados directamente a cada proyecto para conocer tu margen de utilidad exacto.',
    features: [
      'Costeo de materiales y mano de obra por proyecto',
      'Cálculo automático de ganancia y porcentaje de margen real',
      'Control de costos presupuestados vs costos ejecutados',
      'Alertas de proyectos con margen en riesgo'
    ]
  },
  balance: {
    title: 'Balance General & Flujo de Caja',
    category: 'Control Financiero',
    requiredPlanName: 'NOVA Enterprise',
    requiredPlanBadge: 'Exclusivo Plan Enterprise',
    icon: Scale,
    description: 'Visualiza la salud financiera global de tu negocio: ingresos cobrados, costos de proyectos y gastos operativos fijos en un solo estado de resultados consolidado.',
    features: [
      'Utilidad neta real de la empresa consolidada mes a mes',
      'Flujo de caja: facturación vs cobros efectivos',
      'Comparativa de costos operativos vs ingresos totales',
      'Proyección de rentabilidad y alertas de liquidez'
    ]
  },
  reports: {
    title: 'Centro de Reportes Ejecutivos',
    category: 'Inteligencia de Negocio',
    requiredPlanName: 'NOVA Enterprise',
    requiredPlanBadge: 'Exclusivo Plan Enterprise',
    icon: BarChart3,
    description: 'Exporta reportes detallados en PDF y Excel para socios, contadores y gerencia. Gráficos avanzados de rendimiento comercial y financiero.',
    features: [
      'Exportación ejecutiva en PDF y Excel para contabilidad y socios',
      'Análisis detallado de ventas por cliente, vendedor y período',
      'Auditoría y trazabilidad completa de cambios en el sistema',
      'Métricas de conversión y velocidad de ciclo de proyectos'
    ]
  },
  'settings-advanced': {
    title: 'Roles & Permisos Avanzados (RBAC)',
    category: 'Administración Corporativa',
    requiredPlanName: 'NOVA Enterprise',
    requiredPlanBadge: 'Exclusivo Plan Enterprise',
    icon: Settings2,
    description: 'Crea roles personalizados y define exactamente qué módulos y acciones puede ver y editar cada miembro de tu equipo de trabajo.',
    features: [
      'Creación ilimitada de roles personalizados',
      'Permisos granulares por módulo (solo lectura, edición o creación)',
      'Restricción de visualización de precios de costo para operativos',
      'Auditoría de actividad por usuario en tiempo real'
    ]
  }
};

export const LockedModuleView: React.FC<LockedModuleViewProps> = ({ moduleId, currentPlan }) => {
  const navigate = useNavigate();

  const moduleInfo = MODULE_DATA[moduleId] || {
    title: 'Módulo Premium',
    category: 'Funcionalidad Avanzada',
    requiredPlanName: 'NOVA Business o Enterprise',
    requiredPlanBadge: 'Requiere Plan Superior',
    icon: Lock,
    description: 'Este módulo requiere un plan comercial superior para ser utilizado por tu empresa.',
    features: [
      'Herramientas avanzadas de gestión y automatización',
      'Mayor capacidad de usuarios y operaciones',
      'Soporte prioritario corporativo'
    ]
  };

  const Icon = moduleInfo.icon;

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 animate-in fade-in zoom-in-95 duration-200">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden text-center">
        {/* Glow ambient background */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-10 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Lock Icon Badge */}
        <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center mb-6 shadow-lg shadow-amber-500/10">
          <Icon className="w-10 h-10 text-amber-500" />
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-slate-900 border-2 border-amber-400 flex items-center justify-center shadow-md">
            <Lock className="w-3.5 h-3.5 text-amber-300" />
          </div>
        </div>

        {/* Category & Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-3">
          <Crown className="w-3.5 h-3.5 text-amber-500" />
          <span>{moduleInfo.requiredPlanBadge}</span>
        </div>

        {/* Title & Description */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">
          {moduleInfo.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto leading-relaxed mb-6">
          {moduleInfo.description}
        </p>

        {/* Plan Status Notice */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Tu plan actual:</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {currentPlan?.name || 'NOVA Essential'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Desbloquear con {moduleInfo.requiredPlanName}</span>
          </div>
        </div>

        {/* Key Features List */}
        <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-5 mb-8 text-left max-w-lg mx-auto space-y-2.5">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
            Lo que incluye este módulo:
          </span>
          {moduleInfo.features.map((feat, idx) => (
            <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{feat}</span>
            </div>
          ))}
        </div>

        {/* Call to Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/plans')}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-98"
          >
            <span>Ver Planes y Actualizar</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
