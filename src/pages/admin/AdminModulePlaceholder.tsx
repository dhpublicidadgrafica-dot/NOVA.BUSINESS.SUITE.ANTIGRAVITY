import React from 'react';
import { LucideIcon, Sparkles, Database, ShieldAlert, Layers, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface AdminModulePlaceholderProps {
  title: string;
  category: string;
  description: string;
  icon: LucideIcon;
  targetCollection: string;
  plannedFeatures: string[];
  plannedSchemaFields: string[];
  statusLabel?: string;
  actionText?: string;
  actionPath?: string;
}

export const AdminModulePlaceholder: React.FC<AdminModulePlaceholderProps> = ({
  title,
  category,
  description,
  icon: Icon,
  targetCollection,
  plannedFeatures,
  plannedSchemaFields,
  statusLabel = 'Pendiente de integración con backend de producción',
  actionText = 'Ver Empresas Registradas',
  actionPath = '/admin/companies'
}) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#07112B] via-[#0A1D43] to-[#102A63] border border-[#186FFF]/20 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#186FFF] to-[#8F50FF] p-0.5 flex items-center justify-center shrink-0 shadow-md shadow-[#186FFF]/30">
            <div className="w-full h-full bg-[#07112B] rounded-[14px] flex items-center justify-center">
              <Icon className="w-6 h-6 text-[#1CD3FF]" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
              <span>{category}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400">{statusLabel}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate(actionPath)}
          className="px-4 py-2.5 rounded-xl bg-[#186FFF] hover:bg-[#186FFF]/90 text-white text-xs font-bold transition-all shadow-md shadow-[#186FFF]/30 flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <span>{actionText}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Architecture & Firestore Collection Card */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/50 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-white">
            <Database className="w-4 h-4 text-[#1CD3FF]" />
            <span>Especificación de Persistencia & Base de Datos</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Para garantizar la separación estricta entre las finanzas operativas de los clientes y las finanzas de la plataforma NOVA, este módulo se conectará a la colección Firestore central:
          </p>

          <div className="p-3 rounded-xl bg-[#07112B] border border-[#186FFF]/30 font-mono text-xs text-[#1CD3FF]">
            firestore: /{targetCollection}/{'{docId}'}
          </div>

          <div className="space-y-2 pt-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Campos del esquema previsto:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {plannedSchemaFields.map((field) => (
                <span
                  key={field}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300"
                >
                  {field}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Planned Features & Roadmap */}
        <div className="p-6 rounded-3xl bg-[#0A1D43]/50 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-white">
            <Layers className="w-4 h-4 text-[#8F50FF]" />
            <span>Funcionalidades en Desarrollo para este Módulo</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            De acuerdo con la directriz de arquitectura, no se simulan cifras de producción ficticias. Estas capacidades se activarán en las siguientes fases:
          </p>

          <ul className="space-y-2 pt-1">
            {plannedFeatures.map((feat, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1CD3FF] mt-1.5 shrink-0" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
