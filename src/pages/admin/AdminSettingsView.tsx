import React, { useState } from 'react';
import { Sliders, Save, CheckCircle2, Shield, Bell, HelpCircle } from 'lucide-react';
import { useToast } from '@/src/context/ToastContext';

export const AdminSettingsView: React.FC = () => {
  const { addToast } = useToast();
  const [form, setForm] = useState({
    defaultTrialDays: 15,
    platformSupportEmail: 'soporte@novabusiness.co',
    platformSupportWhatsapp: '+57 310 456 7890',
    platformName: 'NOVA BUSINESS SUITE',
    requireApprovalForNewCompanies: false,
    enforceStrictTenantIsolation: true,
    currencyPrimary: 'COP',
    wompiSandboxMode: true
  });
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      addToast('Configuración global de la plataforma guardada correctamente', 'success');
    }, 400);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Parámetros Globales</span>
            <span aria-hidden="true">·</span>
            <span>Sistema Central</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Configuración General de la Plataforma
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Políticas de períodos de prueba gratuitos, canales de atención al cliente y pasarelas de pago.
          </p>
        </div>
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
                Asignados automáticamente al registrarse en el portal público.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Moneda Principal de Cobro
              </label>
              <select
                value={form.currencyPrimary}
                onChange={(e) => setForm({ ...form, currencyPrimary: e.target.value })}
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
                <span className="text-slate-400">Si está marcado, las nuevas empresas quedan en estado pendiente hasta ser aprobadas en el módulo de solicitudes.</span>
              </div>
            </label>
          </div>
        </div>

        {/* Card 2: Canales de Soporte de la Plataforma */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#8F50FF]" />
            <span>Canales Oficiales de Soporte de NOVA</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Correo de Soporte Técnico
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

        {/* Card 3: Seguridad y Pasarela */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/60 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Seguridad y Pasarela de Pagos</span>
          </h3>

          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-[#07112B] border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
              <div>
                <span className="font-bold text-white block">Aislamiento Estricto por companyId</span>
                <span className="text-slate-400">Verificación mandataria en cada consulta Firestore de las empresas cliente.</span>
              </div>
              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 uppercase">
                Activo
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#07112B] border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
              <div>
                <span className="font-bold text-white block">Modo Sandbox Pasarela Wompi</span>
                <span className="text-slate-400">Ambiente de pruebas activo para simulación de transacciones con tarjetas y PSE.</span>
              </div>
              <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-800/60 uppercase">
                Sandbox
              </span>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#186FFF] to-[#8F50FF] hover:opacity-95 text-white text-xs font-bold transition-all shadow-md shadow-[#186FFF]/30 flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Guardando...' : 'Guardar Parámetros'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
