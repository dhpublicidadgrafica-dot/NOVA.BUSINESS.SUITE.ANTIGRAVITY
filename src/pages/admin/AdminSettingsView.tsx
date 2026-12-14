import React, { useEffect, useState } from 'react';
import { Sliders, Save, Shield, HelpCircle, Building2, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  NovaPlatformSettings,
  DEFAULT_PLATFORM_SETTINGS,
  fetchPlatformSettings,
  savePlatformSettings
} from '@/src/services/novaPlatformService';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminSettingsView: React.FC = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState<NovaPlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const data = await fetchPlatformSettings();
      setForm(data);
    } catch (e) {
      console.error(e);
      addToast('No se pudo cargar la configuración global; mostrando valores por defecto', 'warning');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const saved = await savePlatformSettings(form, user?.email || 'SuperAdmin');
      setForm(saved);
      addToast('Configuración global guardada permanentemente en Firestore', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al guardar la configuración global', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <LoadingState message="Cargando parámetros globales de NOVA BUSINESS SUITE..." />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Parámetros Globales</span>
            <span aria-hidden="true">·</span>
            <span>Firestore Persistente</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Configuración General de la Plataforma
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Políticas de prueba gratuita, datos legales/bancarios para facturación oficial de NOVA y canales de soporte.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSettings}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1D43] border border-[#1E3460] text-[#C5CEE0] hover:text-white text-xs font-semibold transition-all self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Recargar
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Políticas de Onboarding y Prueba */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#1CD3FF]" />
            <span>Políticas de Onboarding & Períodos de Prueba</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Días de Prueba Gratuita Predeterminados
              </label>
              <input
                type="number"
                min="0"
                max="90"
                value={form.defaultTrialDays}
                onChange={(e) => setForm({ ...form, defaultTrialDays: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-mono font-bold outline-none focus:border-[#186FFF]"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Asignados automáticamente al registrarse nuevas empresas en el portal público.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Moneda Principal de Cobro
              </label>
              <select
                value={form.currencyPrimary}
                onChange={(e) => setForm({ ...form, currencyPrimary: e.target.value as 'COP' | 'USD' })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-bold outline-none focus:border-[#186FFF]"
              >
                <option value="COP">Peso Colombiano (COP)</option>
                <option value="USD">Dólar Estadounidense (USD)</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-3 p-3 rounded-xl bg-[#07112B] border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireApprovalForNewCompanies}
                onChange={(e) => setForm({ ...form, requireApprovalForNewCompanies: e.target.checked })}
                className="w-4 h-4 rounded text-[#186FFF] focus:ring-0"
              />
              <div className="text-xs">
                <span className="font-bold text-white block">Exigir Aprobación Previa del SuperAdmin</span>
                <span className="text-slate-400">
                  Si está marcado, las nuevas empresas quedan pendientes de revisión en el módulo de Solicitudes.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Card 2: Identidad Legal y Datos Bancarios para Facturación SaaS */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <span>Identidad Legal y Datos de Cobro (Facturas PDF de NOVA)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Nombre Comercial de la Plataforma
              </label>
              <input
                type="text"
                value={form.platformName}
                onChange={(e) => setForm({ ...form, platformName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Razón Social Emisora
              </label>
              <input
                type="text"
                value={form.platformLegalName}
                onChange={(e) => setForm({ ...form, platformLegalName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                NIT / Identificación Tributaria
              </label>
              <input
                type="text"
                value={form.platformTaxId}
                onChange={(e) => setForm({ ...form, platformTaxId: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-mono outline-none focus:border-[#186FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Ciudad / Dirección / Sitio Web
              </label>
              <input
                type="text"
                value={form.platformAddress}
                onChange={(e) => setForm({ ...form, platformAddress: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Datos Bancarios / Instrucciones de Pago (aparecen al pie de cada factura PDF)
            </label>
            <textarea
              rows={2}
              value={form.platformBankInfo}
              onChange={(e) => setForm({ ...form, platformBankInfo: e.target.value })}
              placeholder="Ej. Bancolombia Ahorros #123-456789-00 · Nequi 310... · Enviar comprobante por WhatsApp"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
            />
          </div>
        </div>

        {/* Card 3: Canales de Soporte de la Plataforma */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#8F50FF]" />
            <span>Canales Oficiales de Soporte de NOVA</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Correo Comercial y de Soporte
              </label>
              <input
                type="email"
                value={form.platformSupportEmail}
                onChange={(e) => setForm({ ...form, platformSupportEmail: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Línea de WhatsApp de Asistencia
              </label>
              <input
                type="text"
                value={form.platformSupportWhatsapp}
                onChange={(e) => setForm({ ...form, platformSupportWhatsapp: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-[#07112B] text-sm text-white font-medium outline-none focus:border-[#186FFF]"
              />
            </div>
          </div>
        </div>

        {/* Card 4: Seguridad y Pasarela */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Seguridad Multi-Tenant y Pasarela de Pagos</span>
          </h3>

          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-[#07112B] border border-slate-800 text-xs text-slate-300 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-white block">Aislamiento Estricto por companyId</span>
                <span className="text-slate-400">
                  Verificación obligatoria en cada consulta Firestore de las empresas cliente.
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 uppercase shrink-0">
                Activo
              </span>
            </div>

            <label className="p-3 rounded-xl bg-[#07112B] border border-slate-800 text-xs text-slate-300 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <span className="font-bold text-white block">Modo Sandbox Pasarela Wompi</span>
                <span className="text-slate-400">
                  Desactívalo cuando configures las llaves de producción de Wompi para cobros reales con tarjeta/PSE.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="checkbox"
                  checked={form.wompiSandboxMode}
                  onChange={(e) => setForm({ ...form, wompiSandboxMode: e.target.checked })}
                  className="w-4 h-4 rounded text-[#186FFF]"
                />
                <span
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase border ${
                    form.wompiSandboxMode
                      ? 'bg-blue-950/80 text-blue-300 border-blue-800/60'
                      : 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                  }`}
                >
                  {form.wompiSandboxMode ? 'Sandbox' : 'Producción'}
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Footer & Save button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Última actualización:{' '}
              <strong className="text-slate-300">
                {form.updatedAt ? new Date(form.updatedAt).toLocaleString('es-CO') : 'Pendiente'}
              </strong>
              {form.updatedBy ? ` · por ${form.updatedBy}` : ''}
            </span>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#186FFF] to-[#8F50FF] hover:opacity-95 text-white text-xs font-bold transition-all shadow-md shadow-[#186FFF]/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Guardando en Firestore...' : 'Guardar Configuración Global'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
