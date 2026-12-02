import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Table as TableIcon, 
  Kanban, 
  Filter, 
  X,
  FolderKanban,
  Sliders
} from 'lucide-react';
import { Project, ProjectStatus, Client, Invoice } from '@/src/types';
import { subscribeToProjects, deleteProject } from '@/src/services/projectsService';
import { subscribeToClients } from '@/src/services/clientsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { ProjectTable } from '@/src/components/projects/ProjectTable';
import { ProjectKanban } from '@/src/components/projects/ProjectKanban';
import { ProjectModal } from '@/src/components/projects/ProjectModal';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ClientModal } from '@/src/components/clients/ClientModal';
import { ProjectStatusManagerModal } from '@/src/components/projects/ProjectStatusManagerModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useProjectStatuses } from '@/src/context/BrandContext';

export const Projects: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();
  const { projectStatuses } = useProjectStatuses();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  // View mode
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<ProjectStatus | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [minValue, setMinValue] = useState<number | ''>('');
  const [maxValue, setMaxValue] = useState<number | ''>('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modals
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentSelectedProject, setPaymentSelectedProject] = useState<string | undefined>();
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isStatusManagerOpen, setIsStatusManagerOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  useEffect(() => {
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);
    const unsubC = subscribeToClients(setClients, currentCompany?.id);
    const unsubI = subscribeToInvoices(setInvoices, currentCompany?.id);

    return () => {
      unsubP();
      unsubC();
      unsubI();
    };
  }, [currentCompany?.id]);

  // Filter projects logic
  const filteredProjects = useMemo(() => {
    return projects.filter(p => {
      // Search
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(term);
        const matchesClient = p.clientName && p.clientName.toLowerCase().includes(term);
        const matchesResp = p.responsible && p.responsible.toLowerCase().includes(term);
        if (!matchesName && !matchesClient && !matchesResp) return false;
      }

      // Client
      if (selectedClient && p.clientId !== selectedClient) {
        return false;
      }

      // Status
      if (selectedStatus && p.status !== selectedStatus) {
        return false;
      }

      // Date range
      if (startDate) {
        if (p.date < startDate) return false;
      }
      if (endDate) {
        if (p.date > endDate) return false;
      }

      // Value range
      if (minValue !== '' && p.invoiceValue < Number(minValue)) {
        return false;
      }
      if (maxValue !== '' && p.invoiceValue > Number(maxValue)) {
        return false;
      }

      // Exclude direct sales (managed in dedicated Ventas module)
      if (p.type === 'sale') {
        return false;
      }

      // Payment filter
      if (paymentFilter === 'paid' && p.balance > 0) {
        return false;
      }
      if (paymentFilter === 'pending' && p.balance <= 0) {
        return false;
      }

      return true;
    });
  }, [
    projects,
    searchTerm,
    selectedClient,
    selectedStatus,
    startDate,
    endDate,
    minValue,
    maxValue,
    paymentFilter
  ]);

  const handleDeleteConfirm = async () => {
    if (!projectToDelete) return;
    try {
      await deleteProject(projectToDelete.id, projectToDelete.name, user?.displayName);
      addToast('Proyecto eliminado exitosamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar el proyecto', 'error');
    } finally {
      setProjectToDelete(null);
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedClient('');
    setSelectedStatus('');
    setStartDate('');
    setEndDate('');
    setPaymentFilter('all');
    setMinValue('');
    setMaxValue('');
  };

  const hasActiveFilters = Boolean(
    searchTerm || selectedClient || selectedStatus || startDate || endDate || paymentFilter !== 'all' || minValue !== '' || maxValue !== ''
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Gestión de Proyectos
          </h1>
          <p className="text-xs text-slate-500">
            Control de producción, cronograma, cobros y margen de utilidad
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* View switcher: Table vs Kanban */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
              }`}
              title="Vista de Tabla"
            >
              <TableIcon className="w-4 h-4" />
              <span className="hidden md:inline">Tabla</span>
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`p-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
              }`}
              title="Vista Kanban"
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden md:inline">Kanban</span>
            </button>
          </div>

          {/* Configurar Estados button */}
          <button
            onClick={() => setIsStatusManagerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-all cursor-pointer"
            title="Personalizar los estados y fases del flujo de proyectos"
          >
            <Sliders className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Configurar Estados</span>
          </button>

          {/* New project button */}
          <button
            onClick={() => {
              setProjectToEdit(null);
              setIsProjectModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-lg shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            + NUEVO PROYECTO
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-3 shadow-2xs">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Main search input */}
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por proyecto, cliente o responsable..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Quick Client filter */}
          <select
            value={selectedClient}
            onChange={e => setSelectedClient(e.target.value)}
            className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500"
          >
            <option value="">Todos los clientes</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Quick Status filter */}
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value as ProjectStatus | '')}
            className="text-xs py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-hidden focus:border-blue-500 font-medium"
          >
            <option value="">Todos los estados</option>
            {projectStatuses.map(st => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>

          {/* Advanced toggle */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(prev => !prev)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-colors ${
              showAdvancedFilters || hasActiveFilters
                ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300'
                : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filtros
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="p-2 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
              title="Limpiar filtros"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Extended filters row */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Desde fecha
              </label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Hasta fecha
              </label>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Estado de pago
              </label>
              <select
                value={paymentFilter}
                onChange={e => setPaymentFilter(e.target.value as any)}
                className="w-full py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="all">Cualquiera</option>
                <option value="pending">Con saldo pendiente</option>
                <option value="paid">Totalmente pagado</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Valor Mín / Máx
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  placeholder="Min"
                  value={minValue}
                  onChange={e => setMinValue(e.target.value ? Number(e.target.value) : '')}
                  className="w-1/2 py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono text-[11px]"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxValue}
                  onChange={e => setMaxValue(e.target.value ? Number(e.target.value) : '')}
                  className="w-1/2 py-1.5 px-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono text-[11px]"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main View: Table or Kanban */}
      {filteredProjects.length === 0 ? (
        <EmptyState
          title="No se encontraron proyectos"
          description={hasActiveFilters ? "Prueba cambiando o limpiando los filtros seleccionados." : "Comienza registrando tu primer proyecto en el sistema."}
          actionLabel="+ NUEVO PROYECTO"
          onAction={() => {
            setProjectToEdit(null);
            setIsProjectModalOpen(true);
          }}
          icon={FolderKanban}
        />
      ) : viewMode === 'table' ? (
        <ProjectTable
          projects={filteredProjects}
          onView={(p) => navigate(`/projects/${p.id}`)}
          onEdit={(p) => {
            setProjectToEdit(p);
            setIsProjectModalOpen(true);
          }}
          onRegisterPayment={(p) => {
            setPaymentSelectedProject(p.id);
            setIsPaymentModalOpen(true);
          }}
          onDelete={(p) => setProjectToDelete(p)}
        />
      ) : (
        <ProjectKanban
          projects={filteredProjects}
          onViewProject={(p) => navigate(`/projects/${p.id}`)}
        />
      )}

      {/* Modals */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setProjectToEdit(null);
        }}
        projectToEdit={projectToEdit}
        clients={clients}
        onOpenNewClientModal={() => setIsClientModalOpen(true)}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setPaymentSelectedProject(undefined);
        }}
        projects={projects}
        invoices={invoices}
        initialProjectId={paymentSelectedProject}
      />

      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
      />

      <ProjectStatusManagerModal
        isOpen={isStatusManagerOpen}
        onClose={() => setIsStatusManagerOpen(false)}
      />

      <ConfirmDialog
        isOpen={!!projectToDelete}
        title="¿Eliminar proyecto?"
        message={`¿Estás seguro de que deseas eliminar "${projectToDelete?.name}"? Esta acción borrará el registro de la base de datos.`}
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
};
