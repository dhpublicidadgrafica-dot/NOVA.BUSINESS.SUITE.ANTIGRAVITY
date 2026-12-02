import React, { useState, useEffect } from 'react';
import { 
  FolderKanban, 
  Plus, 
  Edit3, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  RotateCcw, 
  Check, 
  CheckCircle2, 
  AlertTriangle, 
  Sliders, 
  Sparkles,
  Info,
  Eye,
  Layers,
  X
} from 'lucide-react';
import { ProjectCustomStatus, ProjectStatusCategory, Project } from '@/src/types';
import { useProjectStatuses, useBrand } from '@/src/context/BrandContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { subscribeToProjects } from '@/src/services/projectsService';
import { DEFAULT_PROJECT_STATUSES } from '@/src/services/settingsService';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';

const PRESET_STATUS_COLORS = [
  { name: 'Púrpura Creativo', hex: '#8B5CF6' },
  { name: 'Azul Producción', hex: '#3B82F6' },
  { name: 'Cian Neón', hex: '#06B6D4' },
  { name: 'Índigo Corporativo', hex: '#6366F1' },
  { name: 'Ámbar Instalación', hex: '#F59E0B' },
  { name: 'Naranja Taller', hex: '#EA580C' },
  { name: 'Verde Esmeralda', hex: '#10B981' },
  { name: 'Turquesa Término', hex: '#14B8A6' },
  { name: 'Verde Éxito', hex: '#22C55E' },
  { name: 'Rosa Magenta', hex: '#EC4899' },
  { name: 'Rojo Carmesí', hex: '#EF4444' },
  { name: 'Gris Neutro', hex: '#64748B' }
];

export const ProjectStatusManager: React.FC = () => {
  const { projectStatuses, updateProjectStatuses, resetProjectStatuses } = useProjectStatuses();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [editingStatus, setEditingStatus] = useState<ProjectCustomStatus | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isNewStatus, setIsNewStatus] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [statusToDelete, setStatusToDelete] = useState<ProjectCustomStatus | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');

  // Form State
  const [formName, setFormName] = useState('');
  const [formColor, setFormColor] = useState('#3B82F6');
  const [formCategory, setFormCategory] = useState<ProjectStatusCategory>('in_progress');
  const [formDescription, setFormDescription] = useState('');
  const [formIsDefault, setFormIsDefault] = useState(false);

  useEffect(() => {
    const unsub = subscribeToProjects(setProjects);
    return () => unsub();
  }, []);

  const getProjectsCountForStatus = (statusId: string) => {
    return projects.filter(p => p.status === statusId).length;
  };

  const handleOpenNewModal = () => {
    setIsNewStatus(true);
    setEditingStatus(null);
    setFormName('');
    setFormColor('#3B82F6');
    setFormCategory('in_progress');
    setFormDescription('');
    setFormIsDefault(projectStatuses.length === 0);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (status: ProjectCustomStatus) => {
    setIsNewStatus(false);
    setEditingStatus(status);
    setFormName(status.name);
    setFormColor(status.color || '#3B82F6');
    setFormCategory(status.category || 'in_progress');
    setFormDescription(status.description || '');
    setFormIsDefault(!!status.isDefault);
    setIsModalOpen(true);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      addToast('Por favor escribe un nombre para el estado', 'warning');
      return;
    }

    const trimmedName = formName.trim();
    const id = isNewStatus 
      ? trimmedName.toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_]/gi, '') || `STATUS_${Date.now()}`
      : editingStatus!.id;

    // Check duplicate ID for new statuses
    if (isNewStatus && projectStatuses.some(s => s.id === id)) {
      addToast('Ya existe un estado con un identificador similar. Prueba con otro nombre.', 'warning');
      return;
    }

    let updatedStatuses: ProjectCustomStatus[] = [];

    if (isNewStatus) {
      const newStatusObj: ProjectCustomStatus = {
        id,
        name: trimmedName,
        color: formColor,
        category: formCategory,
        order: projectStatuses.length + 1,
        description: formDescription.trim(),
        isDefault: formIsDefault
      };

      if (formIsDefault) {
        updatedStatuses = projectStatuses.map(s => ({ ...s, isDefault: false }));
        updatedStatuses.push(newStatusObj);
      } else {
        updatedStatuses = [...projectStatuses, newStatusObj];
      }
    } else {
      updatedStatuses = projectStatuses.map(s => {
        if (s.id === editingStatus!.id) {
          return {
            ...s,
            name: trimmedName,
            color: formColor,
            category: formCategory,
            description: formDescription.trim(),
            isDefault: formIsDefault
          };
        }
        if (formIsDefault) {
          return { ...s, isDefault: false };
        }
        return s;
      });
    }

    try {
      await updateProjectStatuses(updatedStatuses);
      addToast(
        isNewStatus ? `Estado "${trimmedName}" creado con éxito` : `Estado "${trimmedName}" actualizado`,
        'success'
      );
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      addToast('Error al guardar el estado', 'error');
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= projectStatuses.length) return;

    const list = [...projectStatuses];
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    const reordered = list.map((item, idx) => ({
      ...item,
      order: idx + 1
    }));

    try {
      await updateProjectStatuses(reordered);
    } catch (err) {
      console.error(err);
      addToast('Error al reordenar los estados', 'error');
    }
  };

  const handleSetDefault = async (statusId: string) => {
    const updated = projectStatuses.map(s => ({
      ...s,
      isDefault: s.id === statusId
    }));
    try {
      await updateProjectStatuses(updated);
      addToast('Estado predeterminado inicial actualizado', 'info');
    } catch (err) {
      console.error(err);
      addToast('Error al establecer predeterminado', 'error');
    }
  };

  const handleDeleteStatus = async () => {
    if (!statusToDelete) return;

    if (projectStatuses.length <= 1) {
      addToast('Debe haber al menos 1 estado configurado para la empresa', 'warning');
      setStatusToDelete(null);
      return;
    }

    const count = getProjectsCountForStatus(statusToDelete.id);
    if (count > 0 && !reassignTargetId) {
      addToast('Selecciona a qué estado reasignar los proyectos existentes antes de eliminar', 'warning');
      return;
    }

    try {
      const remaining = projectStatuses.filter(s => s.id !== statusToDelete.id);
      // Ensure at least one default exists
      if (statusToDelete.isDefault && remaining.length > 0) {
        remaining[0].isDefault = true;
      }

      const reordered = remaining.map((item, idx) => ({
        ...item,
        order: idx + 1
      }));

      await updateProjectStatuses(reordered);
      addToast(`Estado "${statusToDelete.name}" eliminado correctamente`, 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar estado', 'error');
    } finally {
      setStatusToDelete(null);
      setReassignTargetId('');
    }
  };

  const handleResetToDefault = async () => {
    try {
      await resetProjectStatuses();
      addToast('Estados de proyectos restablecidos a los valores predeterminados', 'info');
    } catch (err) {
      console.error(err);
      addToast('Error al restablecer los estados', 'error');
    } finally {
      setShowResetConfirm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner explaining company personalization */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-transparent border border-blue-200/80 dark:border-blue-800/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-blue-600 text-white shrink-0 shadow-xs">
            <FolderKanban className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Flujo y Estados Operativos de {currentCompany?.name || 'la Empresa'}
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200">
                Personalizable
              </span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Cada empresa puede definir, renombrar, reordenar y colorear sus propias etapas de producción 
              (diseño, corte, taller, despacho, cobranza, etc.). Los cambios se sincronizan en vivo en el 
              Tablero Kanban, lista de proyectos, reportes y métricas financieras de tu empresa.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs"
            title="Restablecer estados estándar"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer por Defecto
          </button>

          <button
            type="button"
            onClick={handleOpenNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            Nuevo Estado
          </button>
        </div>
      </div>

      {/* Visual Workflow Pipeline Roadmap Preview */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Línea de Producción Actual (Secuencia Kanban)
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            {projectStatuses.length} fases configuradas
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {projectStatuses.map((st, idx) => (
            <React.Fragment key={st.id}>
              <div 
                style={{ 
                  borderColor: `${st.color}50`,
                  backgroundColor: `${st.color}10`
                }}
                className="shrink-0 px-3 py-2 rounded-xl border flex items-center gap-2.5"
              >
                <span 
                  style={{ backgroundColor: st.color }}
                  className="w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 shrink-0" 
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {st.name}
                    </span>
                    {st.isDefault && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-blue-500 text-white">
                        Inicio
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block font-mono">
                    {getProjectsCountForStatus(st.id)} proyectos
                  </span>
                </div>
              </div>

              {idx < projectStatuses.length - 1 && (
                <div className="shrink-0 text-slate-300 dark:text-slate-600 font-bold">
                  →
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Interactive Statuses Table / List */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Listado de Estados de Proyectos
            </h4>
            <p className="text-[11px] text-slate-500">
              Usa las flechas para reordenar las columnas del tablero Kanban o haz clic en editar para cambiar colores y nombres.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {projectStatuses.map((st, index) => {
            const count = getProjectsCountForStatus(st.id);
            const isFirst = index === 0;
            const isLast = index === projectStatuses.length - 1;

            return (
              <div
                key={st.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group"
              >
                {/* Left: Order, Color & Name */}
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Order badge */}
                  <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    #{index + 1}
                  </span>

                  {/* Color dot swatch */}
                  <span
                    style={{ backgroundColor: st.color }}
                    className="w-4 h-4 rounded-full ring-2 ring-white dark:ring-slate-900 shadow-xs shrink-0"
                    title={`Color: ${st.color}`}
                  />

                  {/* Name and badges */}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {st.name}
                      </span>

                      {/* Category Pill */}
                      {st.category === 'completed' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          Completado
                        </span>
                      )}
                      {st.category === 'canceled' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          Cancelado
                        </span>
                      )}
                      {st.category === 'in_progress' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                          En Proceso
                        </span>
                      )}

                      {/* Default badge */}
                      {st.isDefault && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          Predeterminado Inicial
                        </span>
                      )}
                    </div>

                    {st.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {st.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Project count & Action buttons */}
                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  {/* Active project count pill */}
                  <div className="text-right px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <span className="font-bold font-mono text-slate-900 dark:text-white mr-1">
                      {count}
                    </span>
                    {count === 1 ? 'proyecto' : 'proyectos'}
                  </div>

                  {/* Reorder Up/Down */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMove(index, 'up')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      title="Mover arriba en el flujo"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMove(index, 'down')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      title="Mover abajo en el flujo"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Set default button */}
                  {!st.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(st.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors border border-transparent hover:border-blue-200"
                      title="Marcar como estado con el que inician los nuevos proyectos"
                    >
                      Hacer inicial
                    </button>
                  )}

                  {/* Edit button */}
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(st)}
                    className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                    title="Editar estado"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => setStatusToDelete(st)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
                    title="Eliminar estado"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal: Create or Edit Status */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div 
                  style={{ backgroundColor: formColor }}
                  className="w-3.5 h-3.5 rounded-full ring-4 ring-slate-100 dark:ring-slate-800"
                />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isNewStatus ? 'Nuevo Estado de Proyecto' : `Editar Estado: ${editingStatus?.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveStatus} className="p-6 space-y-5 text-xs">
              {/* Name */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] mb-1.5">
                  Nombre del Estado *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="Ej. Diseño Aprobado, Corte Láser, En Instalación..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 font-medium"
                />
              </div>

              {/* Category Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] mb-1.5">
                  Tipo / Categoría del Estado *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'in_progress' as ProjectStatusCategory,
                      title: 'En Proceso',
                      desc: 'Proyecto en producción u operación activa'
                    },
                    {
                      id: 'completed' as ProjectStatusCategory,
                      title: 'Completado',
                      desc: 'Finalizado o entregado a satisfacción'
                    },
                    {
                      id: 'canceled' as ProjectStatusCategory,
                      title: 'Cancelado',
                      desc: 'Suspendido o anulado definitivamente'
                    }
                  ].map(cat => {
                    const isSelected = formCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFormCategory(cat.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100 ring-1 ring-blue-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-xs">{cat.title}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                        </div>
                        <span className="text-[10px] text-slate-500 block leading-tight">
                          {cat.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] mb-2">
                  Color Identificador
                </label>
                
                {/* Presets grid */}
                <div className="grid grid-cols-6 gap-2 mb-3">
                  {PRESET_STATUS_COLORS.map(c => {
                    const isSelected = formColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setFormColor(c.hex)}
                        title={c.name}
                        className={`h-9 rounded-xl flex items-center justify-center transition-transform ${
                          isSelected ? 'scale-105 ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900' : 'hover:scale-102'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {isSelected && <Check className="w-4 h-4 text-white drop-shadow-md" />}
                      </button>
                    );
                  })}
                </div>

                {/* Custom HEX picker */}
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={formColor}
                    onChange={e => setFormColor(e.target.value)}
                    className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={formColor}
                    onChange={e => setFormColor(e.target.value)}
                    placeholder="#3B82F6"
                    className="w-32 px-3 py-1.5 font-mono text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white uppercase"
                  />
                  <span className="text-[11px] text-slate-400">
                    O escribe un código HEX personalizado
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] mb-1.5">
                  Descripción / Instrucciones (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  placeholder="Detalles sobre cuándo un proyecto pasa a esta etapa operativa..."
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {/* Checkbox Default */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={e => setFormIsDefault(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded-sm border-slate-300 focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 text-xs block">
                      Usar como estado inicial predeterminado
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Los nuevos proyectos creados se asignarán a esta fase automáticamente.
                    </span>
                  </div>
                </label>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all"
                >
                  {isNewStatus ? 'Crear Estado' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {statusToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Eliminar estado "{statusToDelete.name}"?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Esta acción retirará esta fase del tablero Kanban y filtros de tu empresa.
                </p>
              </div>
            </div>

            {getProjectsCountForStatus(statusToDelete.id) > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 space-y-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <Info className="w-4 h-4 shrink-0 text-amber-600" />
                  Atención: Hay {getProjectsCountForStatus(statusToDelete.id)} proyectos en este estado.
                </p>
                <p className="text-[11px] leading-tight text-amber-700 dark:text-amber-400">
                  Selecciona a qué nuevo estado deseas transferir esos proyectos antes de eliminar:
                </p>
                <select
                  value={reassignTargetId}
                  onChange={e => setReassignTargetId(e.target.value)}
                  className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-slate-900 dark:text-white font-medium text-xs"
                >
                  <option value="">Selecciona estado destino...</option>
                  {projectStatuses
                    .filter(s => s.id !== statusToDelete.id)
                    .map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="pt-3 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setStatusToDelete(null);
                  setReassignTargetId('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteStatus}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors"
              >
                Confirmar Eliminación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showResetConfirm}
        title="¿Restablecer estados predeterminados?"
        message="Se reiniciará la configuración de fases de tu empresa a los 7 estados de fábrica (Diseño, Producción, Instalación, Revisión, Terminado, Entregado y Cancelado). ¿Deseas continuar?"
        confirmLabel="Sí, restablecer"
        cancelLabel="Cancelar"
        onConfirm={handleResetToDefault}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
};
