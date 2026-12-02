import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { 
  Building2, 
  User, 
  Mail, 
  Lock, 
  Phone, 
  Globe2, 
  FileText, 
  ArrowRight, 
  Loader2, 
  CheckCircle2, 
  Sparkles, 
  ShieldCheck,
  Zap,
  Boxes,
  Coins,
  CalendarClock,
  Scale,
  BarChart3,
  Receipt,
  Users,
  FolderKanban,
  CreditCard
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { useBrand } from '@/src/context/BrandContext';
import { BrandLogo } from '@/src/components/common/BrandLogo';
import { PlanId } from '@/src/types';

const PLAN_DETAILS: Record<PlanId, {
  name: string;
  badge: string;
  price: string;
  usersLimit: string;
  description: string;
  popular?: boolean;
  activeModules: { name: string; highlight?: boolean }[];
}> = {
  'plan-essential': {
    name: 'Essential',
    badge: 'Operativo & Facturación',
    price: '$49.900 COP',
    usersLimit: 'Hasta 2 usuarios incluidos',
    description: 'Gestión comercial, operativa y facturación para pequeñas empresas y talleres.',
    activeModules: [
      { name: 'Panel Principal de Control' },
      { name: 'Gestión de Proyectos & Kanban' },
      { name: 'Directorio de Clientes' },
      { name: 'Facturación y Cuentas por Cobrar' },
      { name: 'Registro de Pagos y Abonos' },
      { name: 'Configuración e Identidad Visual' }
    ]
  },
  'plan-business': {
    name: 'Business',
    badge: 'Recomendado',
    price: '$99.900 COP',
    usersLimit: 'Hasta 5 usuarios incluidos',
    popular: true,
    description: 'Control comercial, inventario completo y gastos fijos para empresas en crecimiento.',
    activeModules: [
      { name: 'Todos los módulos de Essential' },
      { name: 'Módulo de Ventas y Cotizaciones', highlight: true },
      { name: 'Inventario Completo (Compras, Proveedores, Kardex)', highlight: true },
      { name: 'Gastos Mensuales Operativos Fijos', highlight: true },
      { name: 'Alertas automáticas de facturas y costos' }
    ]
  },
  'plan-enterprise': {
    name: 'Enterprise',
    badge: 'Corporativo Total',
    price: '$249.900 COP',
    usersLimit: 'Hasta 10 usuarios incluidos',
    description: 'Potencia ejecutiva completa, costeo de obras, balances financieros y reportes.',
    activeModules: [
      { name: 'Todos los módulos de Business' },
      { name: 'Costos Directos por Proyecto y Margen Real', highlight: true },
      { name: 'Balance General Mensual y Flujo de Caja', highlight: true },
      { name: 'Centro de Reportes Ejecutivos y Exportación', highlight: true },
      { name: 'Roles y Permisos Avanzados (RBAC)', highlight: true },
      { name: 'Soporte VIP Preferencial con Asesor Dedicado', highlight: true }
    ]
  }
};

export const Register: React.FC = () => {
  const { registerCompanyAndAdmin, user } = useAuth();
  const { addToast } = useToast();
  const brand = useBrand();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const queryPlan = searchParams.get('plan') as PlanId;
  const initialPlan: PlanId = (queryPlan === 'plan-essential' || queryPlan === 'plan-business' || queryPlan === 'plan-enterprise')
    ? queryPlan
    : 'plan-business';

  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Colombia');
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [acceptTerms, setAcceptTerms] = useState(false);

  useEffect(() => {
    if (queryPlan && (queryPlan === 'plan-essential' || queryPlan === 'plan-business' || queryPlan === 'plan-enterprise')) {
      setSelectedPlan(queryPlan);
    }
  }, [queryPlan]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!adminName.trim() || !email.trim() || !password || !companyName.trim()) {
      setErrorMsg('Por favor completa todos los campos obligatorios (*)');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener mínimo 6 caracteres');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Las contraseñas ingresadas no coinciden');
      return;
    }

    if (!acceptTerms) {
      setErrorMsg('Debes aceptar los términos y condiciones del servicio');
      return;
    }

    setLoading(true);
    try {
      await registerCompanyAndAdmin({
        adminName: adminName.trim(),
        email: email.trim().toLowerCase(),
        password,
        companyName: companyName.trim(),
        taxId: taxId.trim(),
        phone: phone.trim(),
        country,
        initialPlanId: selectedPlan
      });

      addToast('¡Empresa registrada exitosamente!', 'success');
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setErrorMsg('Este correo ya se encuentra registrado. Inicia sesión en su lugar.');
      } else if (err.code === 'auth/weak-password') {
        setErrorMsg('La contraseña es muy débil. Usa letras y números (mínimo 6 caracteres).');
      } else if (err.code === 'auth/invalid-email') {
        setErrorMsg('El formato del correo electrónico ingresado no es válido.');
      } else {
        setErrorMsg(err.message || 'Error al registrar la empresa. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-10 z-10 my-8">
        {/* LOGO & Header */}
        <div className="text-center mb-8">
          <BrandLogo
            variant="vertical"
            size="lg"
            logoUrl="/logo.png"
            companyName="NOVA BUSINESS SUITE"
            tagline="Crea tu espacio de empresa"
            primaryColor={brand.primaryColor}
            secondaryColor={brand.secondaryColor}
          />
          <p className="mt-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Comienza a administrar tus proyectos y controlar tus finanzas en una plataforma empresarial unificada.
          </p>
        </div>

        {user && (
          <div className="mb-6 p-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs text-blue-950 dark:text-blue-100">
              <span className="font-bold">Sesión activa:</span> {user.displayName || user.email}
              <p className="text-[11px] text-blue-700 dark:text-blue-300 mt-0.5">
                Estás visualizando el formulario público de registro de empresas clientes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-3 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shrink-0 transition-colors shadow-2xs"
            >
              Ir a mi Dashboard
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
            <span>⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Datos de la Empresa */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              1. Información de la Empresa
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Empresa *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="Ej. Gráficas & Publicidad SAS"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  NIT o Identificación Tributaria (Opcional)
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="Ej. 901.458.789-2"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  País
                </label>
                <div className="relative">
                  <Globe2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="Colombia">Colombia</option>
                    <option value="México">México</option>
                    <option value="Perú">Perú</option>
                    <option value="Chile">Chile</option>
                    <option value="Estados Unidos">Estados Unidos</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Administrador Principal */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-2">
              <User className="w-4 h-4" />
              2. Cuenta de Administrador Principal
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tu Nombre Completo *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="Ej. Juan Pérez"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Teléfono / WhatsApp (Opcional)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    placeholder="Ej. +57 310 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Correo Electrónico Corporativo *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder="contacto@tuempresa.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Contraseña *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Confirmar Contraseña *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="Repite la contraseña"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Selección de Plan Inicial & Módulos Activados */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                3. Selecciona el Plan que deseas probar en tu Empresa
              </h2>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 shrink-0">
                Prueba 15 días GRATIS
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(Object.keys(PLAN_DETAILS) as PlanId[]).map((planKey) => {
                const p = PLAN_DETAILS[planKey];
                const isSelected = selectedPlan === planKey;

                return (
                  <div
                    key={planKey}
                    onClick={() => setSelectedPlan(planKey)}
                    className={`cursor-pointer p-4 rounded-2xl border-2 transition-all relative flex flex-col justify-between ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 text-blue-950 dark:text-blue-100 shadow-md ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {p.popular && (
                      <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-600 text-white uppercase shadow-xs">
                        {p.badge}
                      </span>
                    )}

                    <div>
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-sm text-slate-900 dark:text-white">{p.name}</p>
                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 mt-1">{p.price}</p>
                      <p className="text-[10px] text-slate-500 font-medium mt-0.5">{p.usersLimit}</p>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 border-t border-slate-100 dark:border-slate-800 pt-2 leading-snug">
                      {p.description}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Modules Activation Preview Box */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Módulos que se activarán inmediatamente con el plan {PLAN_DETAILS[selectedPlan].name}:
                </span>
                <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                  {PLAN_DETAILS[selectedPlan].usersLimit}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {PLAN_DETAILS[selectedPlan].activeModules.map((mod, idx) => (
                  <div 
                    key={idx} 
                    className={`flex items-start gap-2 p-2 rounded-xl transition-all ${
                      mod.highlight 
                        ? 'bg-blue-100/60 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 font-semibold border border-blue-200/60 dark:border-blue-800/60' 
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="leading-tight text-[11px]">{mod.name}</span>
                  </div>
                ))}
              </div>

              <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                ℹ️ Al registrarte, la empresa se creará de forma aislada en la base de datos principal con estos módulos y roles preconfigurados listos para operar.
              </p>
            </div>
          </div>

          {/* Terms checkbox */}
          <div className="flex items-start gap-3 pt-2">
            <input
              type="checkbox"
              id="terms"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-700"
            />
            <label htmlFor="terms" className="text-xs text-slate-600 dark:text-slate-400 leading-normal">
              Acepto los Términos de Servicio y la Política de Privacidad de NOVA Business Suite. Entiendo que los datos de mi empresa estarán completamente aislados y protegidos.
            </label>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm uppercase tracking-wider shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Configurando espacio de trabajo...
              </>
            ) : (
              <>
                Registrar Empresa y Comenzar
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        {/* Footer login link */}
        <div className="text-center mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          ¿Ya tienes una cuenta de empresa?{' '}
          <Link to="/login" className="font-bold text-blue-600 dark:text-blue-400 hover:underline">
            Inicia sesión aquí
          </Link>
        </div>
      </div>
    </div>
  );
};
