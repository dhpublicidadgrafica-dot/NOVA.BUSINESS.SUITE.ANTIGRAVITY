import React, { useState, useMemo } from 'react';
import { 
  ShieldCheck, 
  Shield, 
  Plus, 
  Edit2, 
  Trash2, 
  RotateCcw, 
  Check, 
  Users, 
  Lock, 
  Unlock, 
  AlertCircle, 
  Info, 
  Sparkles, 
  FolderKanban, 
  Receipt, 
  CreditCard, 
  Coins, 
  CalendarClock, 
  Boxes, 
  Scale, 
  BarChart3, 
  Settings, 
  CheckCircle2,
  X,
  UserCheck,
  Building2,
  HelpCircle
} from 'lucide-react';
import { useTenant } from '@/src/context/TenantContext';
import { useAuth } from '@/src/context/AuthContext';
import { useToast } from '@/src/context/ToastContext';
import { 
  CompanyRoleConfig, 
  RolePermissions, 
  RoleActionPermissions, 
  RoleModulePermissions,
  Membership 
} from '@/src/types';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';

const PALETTE_COLORS = [
  '#2563EB', // Blue
  '#0284C7', // Sky
  '#06B6D4', // Cyan
  '#059669', // Emerald
  '#10B981', // Green
  '#D97706', // Amber
  '#EA580C', // Orange
  '#E11D48', // Rose
  '#7C3AED', // Purple
  '#9333EA', // Violet
  '#475569', // Slate
  '#0F172A', // Dark Navy
];

const MODULE_DEFINITIONS: { key: keyof RoleModulePermissions; label: string; description: string; icon: any }[] = [
  { key: 'dashboard', label: 'Dashboard General', description: 'Métricas, KPIs y alertas en tiempo real', icon: BarChart3 },
  { key: 'projects', label: 'Proyectos & Kanban', description: 'Gestión operativa, órdenes de trabajo y avance', icon: FolderKanban },
  { key: 'clients', label: 'Directorio de Clientes', description: 'Base de datos de contactos, NIT y direcciones', icon: Users },
  { key: 'invoices', label: 'Facturación Comercial', description: 'Emisión, cuentas por cobrar y vencimientos', icon: Receipt },
  { key: 'payments', label: 'Pagos y Abonos', description: 'Registro de recaudos y recibos de caja', icon: CreditCard },
  { key: 'expenses', label: 'Costos de Proyectos', description: 'Costos directos, compras de insumos y materiales', icon: Coins },
  { key: 'monthlyExpenses', label: 'Gastos Mensuales', description: 'Nómina, arriendos, servicios y gastos fijos', icon: CalendarClock },
  { key: 'inventory', label: 'Inventario & Kardex', description: 'Catálogo de existencias, bodegas y suministros', icon: Boxes },
  { key: 'balance', label: 'Balance Financiero', description: 'Utilidad neta, flujo de caja y rentabilidad', icon: Scale },
  { key: 'reports', label: 'Centro de Reportes', description: 'Reportes ejecutivos, análisis y exportación', icon: BarChart3 },
  { key: 'settings', label: 'Configuración Empresa', description: 'Logo, identidad, miembros, estados y roles', icon: Settings },
];

const ACTION_GROUPS: {
  title: string;
  actions: { key: keyof RoleActionPermissions; label: string; description: string }[];
}[] = [
  {
    title: 'Gestión de Proyectos',
    actions: [
      { key: 'createProjects', label: 'Crear nuevos proyectos', description: 'Puede registrar órdenes de trabajo' },
      { key: 'editProjects', label: 'Editar proyectos existentes', description: 'Puede modificar descripción, fechas y responsables' },
      { key: 'changeProjectStatus', label: 'Cambiar etapa en Kanban', description: 'Puede mover tarjetas entre estados de producción' },
      { key: 'deleteProjects', label: 'Eliminar proyectos', description: 'Puede borrar proyectos del sistema' },
      { key: 'viewProjectFinances', label: 'Ver finanzas en proyectos', description: 'Visualiza valor facturado, saldos y márgenes' },
    ]
  },
  {
    title: 'Facturación y Recaudos',
    actions: [
      { key: 'createInvoices', label: 'Generar facturas / cobros', description: 'Puede emitir nuevas cuentas por cobrar' },
      { key: 'editInvoices', label: 'Modificar facturas', description: 'Puede corregir montos y conceptos de facturas' },
      { key: 'deleteInvoices', label: 'Eliminar facturas', description: 'Puede anular o borrar facturas' },
      { key: 'createPayments', label: 'Registrar abonos y pagos', description: 'Puede asentar dinero recibido de clientes' },
      { key: 'deletePayments', label: 'Eliminar registros de pago', description: 'Puede revertir recibos de dinero' },
    ]
  },
  {
    title: 'Costos, Gastos e Inventario',
    actions: [
      { key: 'createExpenses', label: 'Registrar costos y gastos', description: 'Puede cargar compras directas e indirectas' },
      { key: 'deleteExpenses', label: 'Eliminar costos y gastos', description: 'Puede anular registros de egresos' },
      { key: 'adjustInventory', label: 'Ajustar stock en Kardex', description: 'Puede hacer entradas y salidas manuales' },
      { key: 'createPurchases', label: 'Registrar órdenes de compra', description: 'Puede ingresar pedidos a proveedores' },
      { key: 'manageWarehouses', label: 'Gestionar bodegas y traslados', description: 'Configura ubicaciones físicas' },
    ]
  },
  {
    title: 'Clientes y Administración',
    actions: [
      { key: 'createClients', label: 'Registrar nuevos clientes', description: 'Puede dar de alta empresas y personas' },
      { key: 'editClients', label: 'Editar información de clientes', description: 'Actualiza teléfonos, NIT y direcciones' },
      { key: 'deleteClients', label: 'Eliminar clientes', description: 'Puede borrar clientes de la base de datos' },
      { key: 'inviteMembers', label: 'Invitar nuevos colaboradores', description: 'Envía invitaciones al equipo de trabajo' },
      { key: 'editMemberRoles', label: 'Asignar o cambiar roles', description: 'Modifica los permisos de otros usuarios' },
      { key: 'removeMembers', label: 'Dar de baja colaboradores', description: 'Revoca accesos de personal retirado' },
      { key: 'manageCompanySettings', label: 'Administrar identidad y parámetros', description: 'Modifica datos comerciales, colores y estados' },
    ]
  }
];

const PRESET_TEMPLATES: {
  name: string;
  description: string;
  color: string;
  permissions: RolePermissions;
}[] = [
  {
    name: 'Solo Producción / Taller',
    description: 'Acceso focalizado para operarios de taller e instaladores',
    color: '#0284C7',
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: false,
        invoices: false,
        payments: false,
        expenses: false,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: false,
        editProjects: false,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: false,
        createInvoices: false,
        editInvoices: false,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: false,
        deleteExpenses: false,
        adjustInventory: false,
        createPurchases: false,
        manageWarehouses: false,
        createClients: false,
        editClients: false,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    }
  },
  {
    name: 'Ejecutivo Comercial / Ventas',
    description: 'Cotizaciones, atención a clientes y registro de órdenes',
    color: '#D97706',
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: false,
        expenses: false,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: false,
        deleteExpenses: false,
        adjustInventory: false,
        createPurchases: false,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    }
  },
  {
    name: 'Control Financiero & Cobranza',
    description: 'Facturación, cobros, gastos fijos y balance económico',
    color: '#059669',
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: true,
        expenses: true,
        monthlyExpenses: true,
        inventory: true,
        balance: true,
        reports: true,
        settings: false
      },
      actions: {
        createProjects: false,
        editProjects: false,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: true,
        createPayments: true,
        deletePayments: true,
        createExpenses: true,
        deleteExpenses: true,
        adjustInventory: false,
        createPurchases: true,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    }
  },
  {
    name: 'Acceso Total / Dirección',
    description: 'Control absoluto sobre todos los aspectos operativos y configuraciones',
    color: '#2563EB',
    permissions: {
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: true,
        payments: true,
        expenses: true,
        monthlyExpenses: true,
        inventory: true,
        balance: true,
        reports: true,
        settings: true
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: true,
        changeProjectStatus: true,
        viewProjectFinances: true,
        createInvoices: true,
        editInvoices: true,
        deleteInvoices: true,
        createPayments: true,
        deletePayments: true,
        createExpenses: true,
        deleteExpenses: true,
        adjustInventory: true,
        createPurchases: true,
        manageWarehouses: true,
        createClients: true,
        editClients: true,
        deleteClients: true,
        inviteMembers: true,
        editMemberRoles: true,
        removeMembers: true,
        manageCompanySettings: true
      }
    }
  }
];

export const RoleManager: React.FC = () => {
  const { 
    currentCompany, 
    roles, 
    currentRoleConfig, 
    saveRole, 
    deleteRole, 
    resetRoles,
    isSuperAdmin
  } = useTenant();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [editingRole, setEditingRole] = useState<CompanyRoleConfig | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'info' | 'modules' | 'actions'>('info');

  // Delete & Reassign Dialog State
  const [roleToDelete, setRoleToDelete] = useState<CompanyRoleConfig | null>(null);
  const [reassignTargetRoleId, setReassignTargetRoleId] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset confirmation
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Form State for modal
  const [formName, setFormName] = useState('');
  const [formId, setFormId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formColor, setFormColor] = useState('#2563EB');
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [formPermissions, setFormPermissions] = useState<RolePermissions>({
    modules: {
      dashboard: true,
      projects: true,
      clients: true,
      invoices: false,
      payments: false,
      expenses: false,
      monthlyExpenses: false,
      inventory: true,
      balance: false,
      reports: false,
      settings: false
    },
    actions: {
      createProjects: true,
      editProjects: true,
      deleteProjects: false,
      changeProjectStatus: true,
      viewProjectFinances: false,
      createInvoices: false,
      editInvoices: false,
      deleteInvoices: false,
      createPayments: false,
      deletePayments: false,
      createExpenses: false,
      deleteExpenses: false,
      adjustInventory: false,
      createPurchases: false,
      manageWarehouses: false,
      createClients: true,
      editClients: true,
      deleteClients: false,
      inviteMembers: false,
      editMemberRoles: false,
      removeMembers: false,
      manageCompanySettings: false
    }
  });

  // Calculate team members per role
  const membersByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!currentCompany?.id) return counts;
    const localMembers: Membership[] = JSON.parse(localStorage.getItem('nova_local_memberships') || '[]');
    const companyMembers = localMembers.filter(m => m.companyId === currentCompany.id && m.status === 'active');
    
    // Ensure primary admin counted
    if (companyMembers.length === 0) {
      counts['ADMINISTRADOR'] = 1;
    } else {
      companyMembers.forEach(m => {
        counts[m.role] = (counts[m.role] || 0) + 1;
      });
    }
    return counts;
  }, [currentCompany?.id]);

  const handleOpenNewRoleModal = () => {
    setEditingRole(null);
    setFormName('');
    setFormId('');
    setFormDescription('');
    setFormColor('#0284C7');
    setFormIsDefault(false);
    setFormPermissions({
      modules: {
        dashboard: true,
        projects: true,
        clients: true,
        invoices: false,
        payments: false,
        expenses: false,
        monthlyExpenses: false,
        inventory: true,
        balance: false,
        reports: false,
        settings: false
      },
      actions: {
        createProjects: true,
        editProjects: true,
        deleteProjects: false,
        changeProjectStatus: true,
        viewProjectFinances: false,
        createInvoices: false,
        editInvoices: false,
        deleteInvoices: false,
        createPayments: false,
        deletePayments: false,
        createExpenses: false,
        deleteExpenses: false,
        adjustInventory: false,
        createPurchases: false,
        manageWarehouses: false,
        createClients: true,
        editClients: true,
        deleteClients: false,
        inviteMembers: false,
        editMemberRoles: false,
        removeMembers: false,
        manageCompanySettings: false
      }
    });
    setModalTab('info');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (role: CompanyRoleConfig) => {
    setEditingRole(role);
    setFormName(role.name);
    setFormId(role.id);
    setFormDescription(role.description);
    setFormColor(role.color || '#2563EB');
    setFormIsDefault(!!role.isDefault);
    setFormPermissions(JSON.parse(JSON.stringify(role.permissions)));
    setModalTab('info');
    setIsModalOpen(true);
  };

  const handleApplyPreset = (preset: typeof PRESET_TEMPLATES[0]) => {
    setFormColor(preset.color);
    setFormPermissions(JSON.parse(JSON.stringify(preset.permissions)));
    addToast(`Plantilla "${preset.name}" cargada`, 'info');
  };

  const handleToggleModule = (modKey: keyof RoleModulePermissions) => {
    setFormPermissions(prev => ({
      ...prev,
      modules: {
        ...prev.modules,
        [modKey]: !prev.modules[modKey]
      }
    }));
  };

  const handleToggleAction = (actionKey: keyof RoleActionPermissions) => {
    setFormPermissions(prev => ({
      ...prev,
      actions: {
        ...prev.actions,
        [actionKey]: !prev.actions[actionKey]
      }
    }));
  };

  const handleToggleAllActionsInGroup = (actions: { key: keyof RoleActionPermissions }[], targetValue: boolean) => {
    setFormPermissions(prev => {
      const nextActions = { ...prev.actions };
      actions.forEach(a => {
        nextActions[a.key] = targetValue;
      });
      return {
        ...prev,
        actions: nextActions
      };
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      addToast('Ingresa un nombre para el rol', 'error');
      return;
    }

    let finalId = formId.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!finalId) {
      finalId = formName.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]/g, '_');
    }

    if (!editingRole && roles.some(r => r.id === finalId)) {
      addToast(`Ya existe un rol con el código ${finalId}. Elige un nombre o identificador diferente.`, 'error');
      return;
    }

    const roleToSave: CompanyRoleConfig = {
      id: editingRole ? editingRole.id : finalId,
      name: formName.trim(),
      description: formDescription.trim(),
      color: formColor,
      isSystem: editingRole ? editingRole.isSystem : false,
      isDefault: formIsDefault,
      permissions: formPermissions,
      createdAt: editingRole ? editingRole.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await saveRole(roleToSave);
      addToast(editingRole ? 'Rol actualizado con éxito' : 'Nuevo rol creado con éxito', 'success');
      setIsModalOpen(false);
    } catch (err: any) {
      addToast(err.message || 'Error al guardar el rol', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!roleToDelete) return;
    setIsDeleting(true);
    try {
      await deleteRole(roleToDelete.id, reassignTargetRoleId || undefined);
      addToast(`Rol "${roleToDelete.name}" eliminado correctamente`, 'success');
      setRoleToDelete(null);
      setReassignTargetRoleId('');
    } catch (err: any) {
      addToast(err.message || 'Error al eliminar rol', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResetToDefault = async () => {
    try {
      await resetRoles();
      addToast('Roles restablecidos a la configuración de fábrica', 'success');
      setIsResetConfirmOpen(false);
    } catch (err: any) {
      addToast('Error al restablecer roles', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Roles y Permisos del Equipo
                </h3>
                <span className="text-xs text-slate-500">
                  {currentCompany?.name} · Personaliza los accesos a módulos y acciones para cada cargo
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              type="button"
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Restablecer roles por defecto"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden md:inline">Restablecer</span>
            </button>

            <button
              onClick={handleOpenNewRoleModal}
              type="button"
              className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer ml-auto sm:ml-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ CREAR NUEVO ROL</span>
            </button>
          </div>
        </div>

        {/* Current User Session Banner */}
        <div className="mt-5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div 
              style={{ backgroundColor: currentRoleConfig?.color || '#2563EB' }}
              className="w-3.5 h-3.5 rounded-full ring-4 ring-blue-500/10 shrink-0"
            />
            <div>
              <span className="text-slate-500 dark:text-slate-400">Tu rol actual en esta empresa:</span>{' '}
              <strong className="text-slate-900 dark:text-white font-bold">{currentRoleConfig?.name || 'Administrador'}</strong>
              {isSuperAdmin && (
                <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-mono">
                  SUPERADMIN
                </span>
              )}
            </div>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            {roles.length} roles configurados para {currentCompany?.name}
          </span>
        </div>
      </div>

      {/* Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {roles.map(role => {
          const membersCount = membersByRole[role.id] || 0;
          const accessibleModulesCount = Object.values(role.permissions.modules).filter(Boolean).length;
          const allowedActionsCount = Object.values(role.permissions.actions).filter(Boolean).length;

          return (
            <div
              key={role.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between group"
            >
              <div className="space-y-3">
                {/* Header: Color + Name + System tag */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: role.color || '#2563EB' }}
                      className="w-4 h-4 rounded-full shrink-0 shadow-xs ring-2 ring-white dark:ring-slate-900"
                    />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {role.name}
                      </h4>
                      <span className="text-[10px] font-mono text-slate-400 block truncate">
                        ID: {role.id}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {role.isSystem && (
                      <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        SISTEMA
                      </span>
                    )}
                    {role.isDefault && (
                      <span className="px-2 py-0.5 text-[9px] font-bold rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        DEFAULT
                      </span>
                    )}
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[32px]">
                  {role.description || 'Sin descripción personalizada.'}
                </p>

                {/* Stats Chips */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-semibold">{membersCount}</span>
                    <span className="text-slate-400">{membersCount === 1 ? 'miembro' : 'miembros'}</span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="text-blue-600 dark:text-blue-400 font-semibold" title="Módulos con acceso">
                      {accessibleModulesCount}/11 módulos
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold" title="Acciones permitidas">
                      {allowedActionsCount} permisos
                    </span>
                  </div>
                </div>

                {/* Module preview tags */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {MODULE_DEFINITIONS.filter(m => role.permissions.modules[m.key]).slice(0, 4).map(m => (
                    <span
                      key={m.key}
                      className="px-2 py-0.5 text-[10px] rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium"
                    >
                      {m.label.split(' ')[0]}
                    </span>
                  ))}
                  {accessibleModulesCount > 4 && (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-slate-50 dark:bg-slate-800 text-slate-400 font-mono">
                      +{accessibleModulesCount - 4} más
                    </span>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(role)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Editar Permisos</span>
                </button>

                {!role.isSystem && (
                  <button
                    type="button"
                    onClick={() => {
                      setRoleToDelete(role);
                      const fallback = roles.find(r => r.id !== role.id)?.id || 'COLABORADOR';
                      setReassignTargetRoleId(fallback);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                    title="Eliminar rol"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ROLE EDITOR MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-2.5">
                <div 
                  style={{ backgroundColor: formColor }}
                  className="w-4 h-4 rounded-full shadow-xs"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingRole ? `Editar Rol: ${editingRole.name}` : 'Crear Nuevo Rol de Usuario'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Define la identidad y los permisos específicos para {currentCompany?.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Subnav Tabs */}
            <div className="flex items-center gap-2 px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setModalTab('info')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                  modalTab === 'info'
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>1. Información General</span>
              </button>

              <button
                type="button"
                onClick={() => setModalTab('modules')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                  modalTab === 'modules'
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>2. Módulos Habilitados ({Object.values(formPermissions.modules).filter(Boolean).length}/11)</span>
              </button>

              <button
                type="button"
                onClick={() => setModalTab('actions')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                  modalTab === 'actions'
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>3. Acciones & Operaciones</span>
              </button>
            </div>

            {/* Modal Body */}
            <form id="roleForm" onSubmit={handleSaveRole} className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* TAB 1: GENERAL INFO */}
              {modalTab === 'info' && (
                <div className="space-y-5 animate-in fade-in duration-100">
                  {/* Preset Templates Quick Bar */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Plantillas Rápidas Preconfiguradas (1 Clic)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {PRESET_TEMPLATES.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="p-3 text-left rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/50 dark:bg-slate-800/30 transition-all group"
                        >
                          <div className="flex items-center gap-2">
                            <span 
                              style={{ backgroundColor: preset.color }}
                              className="w-2.5 h-2.5 rounded-full shrink-0" 
                            />
                            <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                              {preset.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                            {preset.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {/* Role Name */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Nombre del Rol <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formName}
                        onChange={e => setFormName(e.target.value)}
                        placeholder="Ej: Diseñador Gráfico, Jefe de Taller, Vendedor Senior"
                        className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Role Identifier Code */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Código Identificador (ID)
                      </label>
                      <input
                        type="text"
                        disabled={!!editingRole?.isSystem}
                        value={formId}
                        onChange={e => setFormId(e.target.value.toUpperCase())}
                        placeholder={formName ? formName.toUpperCase().replace(/[^A-Z0-9]/g, '_') : 'EJ: DISENADOR'}
                        className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Descripción de Funciones y Alcance
                    </label>
                    <textarea
                      rows={2}
                      value={formDescription}
                      onChange={e => setFormDescription(e.target.value)}
                      placeholder="Explica qué funciones cumple este integrante en la empresa..."
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  {/* Color Swatch */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Color Distintivo del Rol
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      {PALETTE_COLORS.map(color => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setFormColor(color)}
                          style={{ backgroundColor: color }}
                          className={`w-7 h-7 rounded-full transition-all flex items-center justify-center cursor-pointer ${
                            formColor.toLowerCase() === color.toLowerCase()
                              ? 'ring-2 ring-offset-2 ring-blue-500 scale-110 shadow-sm'
                              : 'hover:scale-105 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {formColor.toLowerCase() === color.toLowerCase() && (
                            <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                          )}
                        </button>
                      ))}

                      <div className="flex items-center gap-2 ml-2">
                        <input
                          type="color"
                          value={formColor}
                          onChange={e => setFormColor(e.target.value)}
                          className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer p-0.5 bg-white dark:bg-slate-800"
                        />
                        <span className="text-xs font-mono text-slate-500 uppercase">{formColor}</span>
                      </div>
                    </div>
                  </div>

                  {/* Default Role Toggle */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsDefault}
                        onChange={e => setFormIsDefault(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-700"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">
                          Asignar este rol automáticamente por defecto
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Se seleccionará por defecto al enviar nuevas invitaciones de equipo en esta empresa.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 2: MODULES */}
              {modalTab === 'modules' && (
                <div className="space-y-4 animate-in fade-in duration-100">
                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <span>
                      Los módulos desmarcados quedarán completamente ocultos en la barra lateral y bloqueados contra acceso directo para los usuarios con este rol.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {MODULE_DEFINITIONS.map(mod => {
                      const Icon = mod.icon;
                      const isEnabled = formPermissions.modules[mod.key];

                      return (
                        <div
                          key={mod.key}
                          onClick={() => handleToggleModule(mod.key)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                            isEnabled
                              ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 shadow-2xs'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/50 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-xl shrink-0 ${isEnabled ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                                {mod.label}
                              </h4>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {mod.description}
                              </p>
                            </div>
                          </div>

                          <div className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                            isEnabled
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800'
                          }`}>
                            {isEnabled && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: ACTIONS & CAPABILITIES */}
              {modalTab === 'actions' && (
                <div className="space-y-6 animate-in fade-in duration-100">
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Control granular de operaciones: Puedes permitir a un colaborador ver proyectos sin ver los valores facturados ni los márgenes de ganancia.
                    </span>
                  </div>

                  {ACTION_GROUPS.map((group, gIdx) => {
                    const allChecked = group.actions.every(a => formPermissions.actions[a.key]);
                    return (
                      <div key={gIdx} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-slate-800">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                            {group.title}
                          </h4>
                          <button
                            type="button"
                            onClick={() => handleToggleAllActionsInGroup(group.actions, !allChecked)}
                            className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            {allChecked ? 'Desmarcar todos' : 'Marcar todos'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {group.actions.map(act => {
                            const isAllowed = formPermissions.actions[act.key];
                            return (
                              <label
                                key={act.key}
                                className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                                  isAllowed
                                    ? 'bg-white dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                                    : 'bg-transparent border-transparent text-slate-500 opacity-60 hover:opacity-100'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isAllowed}
                                  onChange={() => handleToggleAction(act.key)}
                                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-700 mt-0.5"
                                />
                                <div className="text-xs">
                                  <span className="font-semibold block leading-tight">
                                    {act.label}
                                  </span>
                                  <span className="text-[10px] text-slate-400 block mt-0.5">
                                    {act.description}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </form>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40">
              <div className="text-xs text-slate-500">
                {modalTab === 'info' && (
                  <button
                    type="button"
                    onClick={() => setModalTab('modules')}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    Siguiente: Elegir Módulos →
                  </button>
                )}
                {modalTab === 'modules' && (
                  <button
                    type="button"
                    onClick={() => setModalTab('actions')}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    Siguiente: Configurar Acciones →
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  form="roleForm"
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingRole ? 'Guardar Cambios' : 'Crear Rol'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE & REASSIGN MODAL */}
      {roleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Eliminar el rol "{roleToDelete.name}"?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Esta acción retirará esta configuración de permisos de {currentCompany?.name}.
                </p>
              </div>
            </div>

            {/* Check if role has active members */}
            {(membersByRole[roleToDelete.id] || 0) > 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  Atención: Hay {membersByRole[roleToDelete.id]} colaborador(es) con este rol
                </span>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Selecciona a qué rol deseas transferir a estos integrantes para que no queden sin acceso:
                </p>

                <select
                  value={reassignTargetRoleId}
                  onChange={e => setReassignTargetRoleId(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-slate-900 dark:text-white font-medium"
                >
                  {roles.filter(r => r.id !== roleToDelete.id).map(r => (
                    <option key={r.id} value={r.id}>
                      Reasignar a: {r.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ningún miembro activo tiene asignado este rol actualmente.
              </p>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setRoleToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-xs"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, Eliminar Rol'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET TO FACTORY DEFAULTS CONFIRMATION */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="¿Restablecer roles por defecto?"
        message="Se reiniciará la configuración de permisos a los 5 roles predeterminados de fábrica (Administrador General, Administrador Financiero, Gestor de Proyectos, Ejecutivo Comercial y Colaborador/Taller). Los roles personalizados creados por la empresa se restaurarán. ¿Deseas continuar?"
        confirmLabel="Sí, restablecer de fábrica"
        cancelLabel="Cancelar"
        isDestructive={false}
        onConfirm={handleResetToDefault}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
};
