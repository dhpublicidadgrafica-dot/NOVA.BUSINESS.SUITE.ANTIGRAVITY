import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  MessageSquare, 
  FolderKanban, 
  CheckCircle2, 
  DollarSign, 
  Clock, 
  Plus, 
  Edit,
  ShoppingBag 
} from 'lucide-react';
import { Client, Project } from '@/src/types';
import { getClientById, subscribeToClients } from '@/src/services/clientsService';
import { subscribeToProjects, deleteProject } from '@/src/services/projectsService';
import { ProjectTable } from '@/src/components/projects/ProjectTable';
import { ProjectModal } from '@/src/components/projects/ProjectModal';
import { SaleModal } from '@/src/components/sales/SaleModal';
import { ClientModal } from '@/src/components/clients/ClientModal';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { LoadingState } from '@/src/components/common/LoadingState';
import { ErrorState } from '@/src/components/common/ErrorState';
import { MoneyDisplay } from '@/src/components/common/MoneyDisplay';
import { formatMoney } from '@/src/utils/formatters';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';

export const ClientDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [client, setClient] = useState<Client | null>(null);
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isEditClientOpen, setIsEditClientOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentSelectedProject, setPaymentSelectedProject] = useState<string | undefined>();
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    getClientById(id).then(c => {
      if (!isMounted) return;
      if (c) setClient(c);
      setLoading(false);
    });

    const unsubC = subscribeToClients((clientsList) => {
      if (!isMounted) return;
      const matched = clientsList.find(c => c.id === id) || null;
      if (matched) {
        setClient(matched);
        setLoading(false);
      } else if (clientsList.length > 0) {
        setClient((prev) => (prev ? null : prev));
        setLoading(false);
      }
    });

    const unsubP = subscribeToProjects(setAllProjects);
    return () => {
      isMounted = false;
      unsubC();
      unsubP();
    };
  }, [id]);

  const clientProjects = useMemo(() => {
    return allProjects.filter(p => p.clientId === id);
  }, [allProjects, id]);

  // Financial aggregates
  const clientStats = useMemo(() => {
    const valid = clientProjects.filter(p => p.status !== 'CANCELADO');
    const totalBilled = valid.reduce((acc, p) => acc + (p.invoiceValue || 0), 0);
    const totalCosts = valid.reduce((acc, p) => acc + (p.totalCosts || 0), 0);
    const totalPaid = valid.reduce((acc, p) => acc + (p.totalPaid || 0), 0);
    const totalBalance = valid.reduce((acc, p) => acc + (p.balance || 0), 0);
    const totalProfit = totalBilled - totalCosts;

    const activeCount = clientProjects.filter(p => 
      p.status !== 'TERMINADO' && p.status !== 'ENTREGADO' && p.status !== 'CANCELADO'
    ).length;

    const completedCount = clientProjects.filter(p => 
      p.status === 'TERMINADO' || p.status === 'ENTREGADO'
    ).length;

    return {
      totalProjects: clientProjects.length,
      totalBilled,
      totalCosts,
      totalPaid,
      totalBalance,
      totalProfit,
      activeCount,
      completedCount
    };
  }, [clientProjects]);

  if (loading) {
    return <LoadingState message="Cargando perfil del cliente..." />;
  }

  if (!client) {
    return (
      <ErrorState
        title="Cliente no encontrado"
        message="El cliente no existe o fue eliminado."
        onRetry={() => navigate('/clients')}
      />
    );
  }

  const handleDeleteProjectConfirm = async () => {
    if (!projectToDelete) return;
    try {
      await deleteProject(projectToDelete.id, projectToDelete.name, user?.displayName);
      addToast('Proyecto eliminado exitosamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar proyecto', 'error');
    } finally {
      setProjectToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Back button */}
      <div>
        <button
          onClick={() => navigate('/clients')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Clientes
        </button>
      </div>

      {/* Client Profile Card */}
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800 flex items-center justify-center font-bold text-lg text-blue-600 dark:text-blue-400">
                {client.name.substring(0, 2).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {client.name}
                </h1>
                <p className="text-xs font-mono text-slate-500">
                  NIT / Identificación: {client.identification || 'No registrado'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-2">
              {client.contactName && (
                <span>Contacto: <strong className="text-slate-800 dark:text-slate-200">{client.contactName}</strong></span>
              )}
              {client.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {client.phone}
                </span>
              )}
              {client.whatsapp && (
                <a
                  href={`https://wa.me/${client.whatsapp.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-emerald-600 font-semibold hover:underline"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              )}
              {client.email && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {client.email}
                </span>
              )}
              {client.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {client.address ? `${client.address}, ${client.city}` : client.city}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditClientOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5" />
              Editar Cliente
            </button>
            <button
              onClick={() => {
                setProjectToEdit(null);
                setIsProjectModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              + Nuevo Proyecto
            </button>
            <button
              onClick={() => setIsSaleModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
              title="Registrar una nueva venta para este cliente"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              + Nueva Venta
            </button>
          </div>
        </div>

        {/* Client KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800/80">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Proyectos
            </span>
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
              {clientStats.totalProjects}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {clientStats.activeCount} activos · {clientStats.completedCount} finalizados
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Facturado
            </span>
            <span className="text-base font-bold font-mono text-slate-900 dark:text-white block mt-0.5">
              {formatMoney(clientStats.totalBilled)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Pagado
            </span>
            <span className="text-base font-bold font-mono text-teal-600 dark:text-teal-400 block mt-0.5">
              {formatMoney(clientStats.totalPaid)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Saldo Pendiente
            </span>
            <span className={`text-base font-bold font-mono block mt-0.5 ${clientStats.totalBalance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}`}>
              {formatMoney(clientStats.totalBalance)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Ganancia Generada
            </span>
            <span className={`text-base font-bold font-mono block mt-0.5 ${clientStats.totalProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
              {formatMoney(clientStats.totalProfit)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Tasa de Pago
            </span>
            <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 block mt-0.5">
              {clientStats.totalBilled > 0 ? Math.round((clientStats.totalPaid / clientStats.totalBilled) * 100) : 0}%
            </span>
          </div>
        </div>
      </div>

      {/* Projects History for this client */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Historial de Proyectos del Cliente
            </h2>
            <p className="text-xs text-slate-500">
              Todos los proyectos contratados por {client.name}
            </p>
          </div>
        </div>

        {clientProjects.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Este cliente no tiene proyectos asignados todavía.
          </div>
        ) : (
          <ProjectTable
            projects={clientProjects}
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
        )}
      </div>

      {/* MODALS */}
      {client && (
        <SaleModal
          isOpen={isSaleModalOpen}
          onClose={() => setIsSaleModalOpen(false)}
          preselectedClientId={client.id}
        />
      )}

      <ClientModal
        isOpen={isEditClientOpen}
        onClose={() => {
          setIsEditClientOpen(false);
          if (id) getClientById(id).then(setClient);
        }}
        clientToEdit={client}
      />

      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => {
          setIsProjectModalOpen(false);
          setProjectToEdit(null);
        }}
        projectToEdit={projectToEdit}
        clients={[client]}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setPaymentSelectedProject(undefined);
        }}
        projects={clientProjects}
        invoices={[]}
        initialProjectId={paymentSelectedProject}
      />

      <ConfirmDialog
        isOpen={!!projectToDelete}
        title="¿Eliminar proyecto?"
        message={`¿Estás seguro de que deseas eliminar "${projectToDelete?.name}"?`}
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteProjectConfirm}
        onCancel={() => setProjectToDelete(null)}
      />
    </div>
  );
};
