import React, { useState } from 'react';
import { Project, ProjectStatus } from '@/src/types';
import { formatMoney, formatDate } from '@/src/utils/formatters';
import { updateProjectStatus } from '@/src/services/projectsService';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useProjectStatuses } from '@/src/context/BrandContext';
import { Calendar, User, MoveRight } from 'lucide-react';

interface ProjectKanbanProps {
  projects: Project[];
  onViewProject: (project: Project) => void;
}

export const ProjectKanban: React.FC<ProjectKanbanProps> = ({
  projects,
  onViewProject
}) => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const { projectStatuses } = useProjectStatuses();
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [activeDropColumn, setActiveDropColumn] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, projectId: string) => {
    e.dataTransfer.setData('text/plain', projectId);
    setDraggedProjectId(projectId);
  };

  const handleDragOver = (e: React.DragEvent, colStatus: string) => {
    e.preventDefault();
    setActiveDropColumn(colStatus);
  };

  const handleDragLeave = () => {
    setActiveDropColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, newStatus: string) => {
    e.preventDefault();
    setActiveDropColumn(null);
    const pId = e.dataTransfer.getData('text/plain') || draggedProjectId;
    if (!pId) return;

    const project = projects.find(p => p.id === pId);
    if (!project || project.status === newStatus) return;

    try {
      await updateProjectStatus(
        project.id,
        newStatus as ProjectStatus,
        project.status,
        project.name,
        user?.displayName || 'Administrador'
      );
      addToast(`Proyecto movido a "${newStatus}"`, 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al actualizar el estado del proyecto', 'error');
    } finally {
      setDraggedProjectId(null);
    }
  };

  const handleQuickMove = async (project: Project, newStatus: string) => {
    if (project.status === newStatus) return;
    try {
      await updateProjectStatus(
        project.id,
        newStatus as ProjectStatus,
        project.status,
        project.name,
        user?.displayName || 'Administrador'
      );
      addToast(`Proyecto movido a "${newStatus}"`, 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al actualizar el estado del proyecto', 'error');
    }
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 pt-1 items-start min-h-[600px]">
      {projectStatuses.map(col => {
        const columnProjects = projects.filter(p => 
          p.status === col.id || 
          (p.status && p.status.toLowerCase() === col.name.toLowerCase()) || 
          (!p.status && col.isDefault)
        );
        const columnTotalValue = columnProjects.reduce((acc, curr) => acc + (curr.invoiceValue || 0), 0);
        const isTarget = activeDropColumn === col.id;

        return (
          <div
            key={col.id}
            onDragOver={e => handleDragOver(e, col.id)}
            onDragLeave={handleDragLeave}
            onDrop={e => handleDrop(e, col.id)}
            className={`w-72 shrink-0 rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border transition-all duration-150 flex flex-col max-h-[78vh] ${
              isTarget 
                ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 ring-2 ring-blue-500/20' 
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            {/* Column Header */}
            <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span 
                  style={{ backgroundColor: col.color || '#3B82F6' }}
                  className="w-2.5 h-2.5 rounded-full shrink-0" 
                />
                <h3 
                  style={{ color: col.color || undefined }}
                  className="text-xs font-bold uppercase tracking-wider truncate"
                  title={col.name}
                >
                  {col.name}
                </h3>
                <span className="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded shrink-0">
                  {columnProjects.length}
                </span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0 ml-1">
                {formatMoney(columnTotalValue)}
              </span>
            </div>

            {/* Column Cards Container */}
            <div className="p-2.5 flex-1 overflow-y-auto space-y-2.5">
              {columnProjects.length === 0 ? (
                <div className="h-28 flex items-center justify-center border border-dashed border-slate-300/80 dark:border-slate-800 rounded-lg text-xs text-slate-400">
                  Arrastra aquí
                </div>
              ) : (
                columnProjects.map(project => (
                  <div
                    key={project.id}
                    draggable
                    onDragStart={e => handleDragStart(e, project.id)}
                    className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs hover:shadow-sm cursor-grab active:cursor-grabbing hover:border-blue-300 dark:hover:border-blue-600 transition-all group"
                  >
                    {/* Project Name */}
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h4
                        onClick={() => onViewProject(project)}
                        className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 cursor-pointer line-clamp-2 leading-snug transition-colors"
                      >
                        {project.name}
                      </h4>
                    </div>

                    {/* Client */}
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mb-2">
                      {project.clientName || 'Cliente no asignado'}
                    </p>

                    {/* Financial summary */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Factura</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {formatMoney(project.invoiceValue)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Saldo</span>
                        <span className={`font-bold ${project.balance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
                          {formatMoney(project.balance)}
                        </span>
                      </div>
                    </div>

                    {/* Footer metadata: Responsible & Date */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                      <span className="flex items-center gap-1 truncate max-w-[120px]" title={project.responsible}>
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{project.responsible || 'Admin'}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono shrink-0">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        <span>{formatDate(project.deliveryDate || project.date)}</span>
                      </span>
                    </div>

                    {/* Quick Move drop selector for mobile & quick actions */}
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <MoveRight className="w-2.5 h-2.5" /> Mover:
                      </span>
                      <select
                        value={project.status}
                        onChange={e => handleQuickMove(project, e.target.value as ProjectStatus)}
                        className="text-[10px] py-0.5 px-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300"
                        onClick={e => e.stopPropagation()}
                      >
                        {projectStatuses.map(k => (
                          <option key={k.id} value={k.id}>
                            {k.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}

      {/* Unassigned / Legacy projects column if any exist */}
      {(() => {
        const unassigned = projects.filter(
          p => p.status && !projectStatuses.some(col => col.id === p.status || (p.status && col.name.toLowerCase() === p.status.toLowerCase()))
        );
        if (unassigned.length === 0) return null;
        const totalVal = unassigned.reduce((acc, curr) => acc + (curr.invoiceValue || 0), 0);

        return (
          <div
            key="unassigned_column"
            className="w-72 shrink-0 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 flex flex-col max-h-[78vh]"
          >
            <div className="p-3.5 border-b border-amber-200 dark:border-amber-800/60 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200 truncate">
                  Por Reclasificar
                </h3>
                <span className="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 rounded shrink-0">
                  {unassigned.length}
                </span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-400 shrink-0 ml-1">
                {formatMoney(totalVal)}
              </span>
            </div>

            <div className="p-2.5 flex-1 overflow-y-auto space-y-2.5">
              {unassigned.map(project => (
                <div
                  key={project.id}
                  draggable
                  onDragStart={e => handleDragStart(e, project.id)}
                  className="p-3 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-xl shadow-2xs hover:shadow-sm cursor-grab active:cursor-grabbing hover:border-blue-400 transition-all group"
                >
                  <h4
                    onClick={() => onViewProject(project)}
                    className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 cursor-pointer line-clamp-2 leading-snug"
                  >
                    {project.name}
                  </h4>
                  <p className="text-[11px] font-medium text-slate-500 truncate mt-1">
                    {project.clientName || 'Cliente no asignado'}
                  </p>
                  <div className="mt-2 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    Estado anterior: {project.status || 'Sin estado'}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <MoveRight className="w-2.5 h-2.5" /> Reclasificar:
                    </span>
                    <select
                      value=""
                      onChange={e => handleQuickMove(project, e.target.value as ProjectStatus)}
                      className="text-[10px] py-0.5 px-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <option value="">Elegir etapa...</option>
                      {projectStatuses.map(k => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
