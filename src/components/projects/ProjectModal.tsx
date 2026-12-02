import React, { useState, useEffect } from 'react';
import { X, Calculator, Plus, AlertCircle } from 'lucide-react';
import { Project, ProjectStatus, Client } from '@/src/types';
import { calculateProfit, calculateProfitMargin, calculateBalance } from '@/src/utils/calculations';
import { formatMoney, getTodayDateString } from '@/src/utils/formatters';
import { createProject, updateProject } from '@/src/services/projectsService';
import { createClient } from '@/src/services/clientsService';
import { useToast } from '@/src/context/ToastContext';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useProjectStatuses } from '@/src/context/BrandContext';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectToEdit?: Project | null;
  clients: Client[];
  onOpenNewClientModal?: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  projectToEdit,
  clients,
  onOpenNewClientModal
}) => {
  const { user } = useAuth();
  const { currentCompany } = useTenant();
  const { addToast } = useToast();
  const { projectStatuses } = useProjectStatuses();

  const defaultStatusId = projectStatuses.find(s => s.isDefault)?.id || projectStatuses[0]?.id || 'DISEÑO';

  const [name, setName] = useState('');
  const [clientId, setClientId] = useState('');
  const [inlineClientName, setInlineClientName] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [deliveryDate, setDeliveryDate] = useState('');
  const [description, setDescription] = useState('');
  const [invoiceValue, setInvoiceValue] = useState<number | ''>('');
  const [totalCosts, setTotalCosts] = useState<number | ''>('');
  const [initialPaid, setInitialPaid] = useState<number | ''>('');
  const [status, setStatus] = useState<ProjectStatus>(defaultStatusId);
  const [responsible, setResponsible] = useState('');
  const [observations, setObservations] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (projectToEdit) {
      setName(projectToEdit.name || '');
      setClientId(projectToEdit.clientId || '');
      setInlineClientName(projectToEdit.clientName || '');
      setDate(projectToEdit.date || getTodayDateString());
      setDeliveryDate(projectToEdit.deliveryDate || '');
      setDescription(projectToEdit.description || '');
      setInvoiceValue(projectToEdit.invoiceValue ?? '');
      setTotalCosts(projectToEdit.totalCosts ?? '');
      setInitialPaid(projectToEdit.totalPaid ?? '');
      setStatus(projectToEdit.status || defaultStatusId);
      setResponsible(projectToEdit.responsible || '');
      setObservations(projectToEdit.observations || '');
    } else {
      setName('');
      setClientId(clients.length > 0 ? clients[0].id : '');
      setInlineClientName('');
      setDate(getTodayDateString());
      setDeliveryDate('');
      setDescription('');
      setInvoiceValue('');
      setTotalCosts('');
      setInitialPaid('');
      setStatus(defaultStatusId);
      setResponsible(user?.displayName || 'Administrador');
      setObservations('');
    }
  }, [projectToEdit, isOpen, clients, user, defaultStatusId]);

  if (!isOpen) return null;

  // Real-time automatic calculations
  const numValue = Number(invoiceValue) || 0;
  const numCosts = Number(totalCosts) || 0;
  const numPaid = Number(initialPaid) || 0;

  const currentProfit = calculateProfit(numValue, numCosts);
  const currentMargin = calculateProfitMargin(currentProfit, numValue);
  const currentBalance = calculateBalance(numValue, numPaid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      addToast('Por favor ingresa el nombre del proyecto', 'warning');
      return;
    }
    if (numValue <= 0) {
      addToast('El valor facturado debe ser mayor a 0', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      let resolvedClientId = clientId;
      let resolvedClientName = '';

      // If no client is chosen or clients list is empty, auto-create client in the active company
      if (!resolvedClientId) {
        const clientNameInput = inlineClientName.trim() || 'Cliente General';
        const newClientId = await createClient({
          name: clientNameInput,
          companyId: currentCompany?.id,
          identification: '',
          contactName: clientNameInput,
          phone: '',
          whatsapp: '',
          email: '',
          address: '',
          city: '',
          observations: 'Registrado automáticamente al crear proyecto'
        }, user?.displayName, currentCompany?.id);

        resolvedClientId = newClientId;
        resolvedClientName = clientNameInput;
      } else {
        const selectedClient = clients.find(c => c.id === resolvedClientId);
        resolvedClientName = selectedClient ? selectedClient.name : '';
      }

      if (projectToEdit) {
        await updateProject(projectToEdit.id, {
          name,
          companyId: currentCompany?.id,
          clientId: resolvedClientId,
          clientName: resolvedClientName,
          date,
          deliveryDate,
          description,
          invoiceValue: numValue,
          totalCosts: numCosts,
          totalPaid: numPaid,
          status,
          responsible,
          observations
        }, user?.displayName);
        addToast('Proyecto actualizado correctamente', 'success');
      } else {
        await createProject({
          name,
          companyId: currentCompany?.id,
          clientId: resolvedClientId,
          clientName: resolvedClientName,
          date,
          deliveryDate,
          description,
          invoiceValue: numValue,
          totalCosts: numCosts,
          initialPaid: numPaid,
          status,
          responsible,
          observations
        }, user?.displayName, currentCompany?.id);
        addToast('Proyecto creado y guardado correctamente en tu empresa', 'success');
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      addToast('Error al guardar el proyecto', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {projectToEdit ? 'Editar Proyecto' : '+ Nuevo Proyecto'}
            </h2>
            <p className="text-xs text-slate-500">
              Registra los parámetros operativos y financieros del proyecto
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Main Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nombre del proyecto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ej. Fachada volumétrica exterior y avisos LED"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Client selector with "+ Nuevo Cliente" quick action */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cliente *
                </label>
                {onOpenNewClientModal && (
                  <button
                    type="button"
                    onClick={onOpenNewClientModal}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Nuevo Cliente
                  </button>
                )}
              </div>
              {clients.length === 0 ? (
                <div>
                  <input
                    type="text"
                    value={inlineClientName}
                    onChange={e => setInlineClientName(e.target.value)}
                    placeholder="Nombre del cliente o empresa"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Se registrará automáticamente en la base de datos de tu empresa.</p>
                </div>
              ) : (
                <select
                  value={clientId}
                  onChange={e => setClientId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                >
                  <option value="">-- Seleccionar cliente --</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.identification ? `(${c.identification})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                {projectToEdit ? 'Estado del proyecto *' : 'Estado inicial *'}
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 font-medium"
              >
                {projectStatuses.map(st => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fecha de inicio *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Fecha de entrega estimada
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={e => setDeliveryDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Responsable del proyecto
              </label>
              <input
                type="text"
                value={responsible}
                onChange={e => setResponsible(e.target.value)}
                placeholder="Ej. David Herrera"
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Descripción del trabajo
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Alcance, especificaciones técnicas y materiales..."
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Financials & Real-time Calculations */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              <Calculator className="w-4 h-4 text-blue-600" />
              Parámetros Financieros (COP)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Valor factura *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    required
                    value={invoiceValue}
                    onChange={e => setInvoiceValue(e.target.value ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Costos estimados
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={totalCosts}
                    onChange={e => setTotalCosts(e.target.value ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Abono inicial recibido
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-mono text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={initialPaid}
                    onChange={e => setInitialPaid(e.target.value ? Number(e.target.value) : '')}
                    placeholder="0"
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Real-time calculated indicators banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-700/60">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Ganancia Proyectada
                </span>
                <span className={`text-base font-bold font-mono tabular-nums ${currentProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                  {formatMoney(currentProfit)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Valor factura - Costos
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Margen de Ganancia
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {currentMargin}%
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Ganancia / Valor factura × 100
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Saldo Pendiente
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(currentBalance)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Valor factura - Abonos
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Observaciones adicionales
            </label>
            <textarea
              rows={2}
              value={observations}
              onChange={e => setObservations(e.target.value)}
              placeholder="Notas comerciales, acuerdos de entrega o detalles de pago..."
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg shadow-sm transition-colors"
            >
              {isSubmitting ? 'Guardando...' : projectToEdit ? 'Actualizar Proyecto' : 'Crear Proyecto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
