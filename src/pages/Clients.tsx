import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Users, Phone, Building2 } from 'lucide-react';
import { Client, Project } from '@/src/types';
import { subscribeToClients, deleteClient } from '@/src/services/clientsService';
import { subscribeToProjects } from '@/src/services/projectsService';
import { ClientTable } from '@/src/components/clients/ClientTable';
import { ClientModal } from '@/src/components/clients/ClientModal';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { EmptyState } from '@/src/components/common/EmptyState';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';

export const Clients: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);

  useEffect(() => {
    const unsubC = subscribeToClients(setClients, currentCompany?.id);
    const unsubP = subscribeToProjects(setProjects, currentCompany?.id);

    return () => {
      unsubC();
      unsubP();
    };
  }, [currentCompany?.id]);

  const filteredClients = useMemo(() => {
    if (!searchTerm.trim()) return clients;
    const term = searchTerm.toLowerCase();
    return clients.filter(c => 
      c.name.toLowerCase().includes(term) ||
      (c.identification && c.identification.toLowerCase().includes(term)) ||
      (c.contactName && c.contactName.toLowerCase().includes(term)) ||
      (c.city && c.city.toLowerCase().includes(term))
    );
  }, [clients, searchTerm]);

  const handleDeleteConfirm = async () => {
    if (!clientToDelete) return;
    try {
      await deleteClient(clientToDelete.id, clientToDelete.name, user?.displayName);
      addToast('Cliente eliminado correctamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al eliminar cliente', 'error');
    } finally {
      setClientToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Directorio de Clientes
          </h1>
          <p className="text-xs text-slate-500">
            Administración de cuentas comerciales, contactos corporativos y estados de cartera
          </p>
        </div>

        <button
          onClick={() => {
            setClientToEdit(null);
            setIsClientModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-lg shadow-xs transition-all"
        >
          <Plus className="w-4 h-4" />
          + NUEVO CLIENTE
        </button>
      </div>

      {/* Search Input */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por nombre, NIT, contacto o ciudad..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
          />
        </div>
      </div>

      {/* Clients Table or Empty State */}
      {filteredClients.length === 0 ? (
        <EmptyState
          title="No se encontraron clientes"
          description={searchTerm ? "No hay resultados para tu búsqueda." : "Registra tu primer cliente para comenzar a asignar proyectos."}
          actionLabel="+ NUEVO CLIENTE"
          onAction={() => {
            setClientToEdit(null);
            setIsClientModalOpen(true);
          }}
          icon={Users}
        />
      ) : (
        <ClientTable
          clients={filteredClients}
          projects={projects}
          onView={(c) => navigate(`/clients/${c.id}`)}
          onEdit={(c) => {
            setClientToEdit(c);
            setIsClientModalOpen(true);
          }}
          onDelete={(c) => setClientToDelete(c)}
        />
      )}

      {/* Modals */}
      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => {
          setIsClientModalOpen(false);
          setClientToEdit(null);
        }}
        clientToEdit={clientToEdit}
      />

      <ConfirmDialog
        isOpen={!!clientToDelete}
        title="¿Eliminar cliente?"
        message={`¿Estás seguro de que deseas eliminar a "${clientToDelete?.name}"? Esta acción removerá el cliente del directorio.`}
        confirmLabel="Sí, eliminar"
        isDestructive
        onConfirm={handleDeleteConfirm}
        onCancel={() => setClientToDelete(null)}
      />
    </div>
  );
};
