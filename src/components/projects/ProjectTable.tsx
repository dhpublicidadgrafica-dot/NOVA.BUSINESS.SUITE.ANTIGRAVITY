import React from 'react';
import { Eye, Edit, DollarSign, Trash2 } from 'lucide-react';
import { Project } from '@/src/types';
import { StatusBadge } from '@/src/components/common/StatusBadge';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { DateDisplay } from '@/src/components/common/DateDisplay';
import { useTenant } from '@/src/context/TenantContext';

interface ProjectTableProps {
  projects: Project[];
  onView: (project: Project) => void;
  onEdit: (project: Project) => void;
  onRegisterPayment: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export const ProjectTable: React.FC<ProjectTableProps> = ({
  projects,
  onView,
  onEdit,
  onRegisterPayment,
  onDelete
}) => {
  const { hasPermission } = useTenant();
  const canViewMargins = hasPermission('viewProjectFinances');
  const canDelete = hasPermission('deleteProjects');
  const canEdit = hasPermission('editProjects');
  const canPay = hasPermission('createPayments');
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
            <th className="py-3 px-3.5">Fecha</th>
            <th className="py-3 px-3.5 min-w-[200px]">Proyecto</th>
            <th className="py-3 px-3.5">Cliente</th>
            <th className="py-3 px-3.5 text-right">Valor Factura</th>
            <th className="py-3 px-3.5 text-right">Costos</th>
            <th className="py-3 px-3.5 text-right">Ganancia</th>
            <th className="py-3 px-3.5 text-right">Abonado</th>
            <th className="py-3 px-3.5 text-right">Saldo</th>
            <th className="py-3 px-3.5 text-center">Estado</th>
            <th className="py-3 px-3.5 text-center min-w-[130px]">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {projects.map((project) => (
            <tr
              key={project.id}
              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
            >
              <td className="py-3 px-3.5 whitespace-nowrap">
                <DateDisplay date={project.date} />
              </td>

              <td className="py-3 px-3.5">
                <div className="flex items-center gap-1.5">
                  {project.type === 'sale' && (
                    <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                      VENTA
                    </span>
                  )}
                  <button
                    onClick={() => onView(project)}
                    className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-left line-clamp-1 block transition-colors"
                  >
                    {project.name}
                  </button>
                </div>
                {project.responsible && (
                  <span className="text-[11px] text-slate-400 block truncate">
                    Resp: {project.responsible}
                  </span>
                )}
              </td>

              <td className="py-3 px-3.5 whitespace-nowrap">
                <span className="font-medium text-slate-700 dark:text-slate-300 block truncate max-w-[160px]">
                  {project.clientName || 'N/A'}
                </span>
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={project.invoiceValue} size="sm" />
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={project.totalCosts} size="sm" variant="negative" />
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                {canViewMargins ? (
                  <div className="flex flex-col items-end">
                    <MoneyDisplay
                      amount={project.profit}
                      size="sm"
                      variant={project.profit >= 0 ? 'positive' : 'negative'}
                    />
                    <span className="text-[10px] font-mono text-slate-400">
                      {project.profitMargin}%
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] font-mono text-slate-400 italic">
                    Protegido
                  </span>
                )}
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay amount={project.totalPaid} size="sm" variant="positive" />
              </td>

              <td className="py-3 px-3.5 text-right whitespace-nowrap">
                <MoneyDisplay
                  amount={project.balance}
                  size="sm"
                  variant={project.balance > 0 ? 'default' : 'neutral'}
                />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <StatusBadge status={project.status} size="sm" />
              </td>

              <td className="py-3 px-3.5 text-center whitespace-nowrap">
                <div className="flex items-center justify-center gap-1">
                  <button
                    onClick={() => onView(project)}
                    className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                    title="Ver detalle"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {canPay && (
                    <button
                      onClick={() => onRegisterPayment(project)}
                      className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Registrar abono"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {canEdit && (
                    <button
                      onClick={() => onEdit(project)}
                      className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Editar proyecto"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => onDelete(project)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                      title="Eliminar proyecto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
