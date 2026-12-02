import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Building2, 
  User, 
  ShieldCheck, 
  Sliders, 
  Coins, 
  Calculator, 
  Database, 
  Save, 
  RotateCcw,
  Trash2,
  CheckCircle2,
  Users,
  CreditCard,
  UserPlus,
  Mail,
  Zap,
  ArrowRight,
  Crown,
  Upload,
  Image as ImageIcon,
  Palette,
  Eye,
  RefreshCw,
  FileImage,
  FolderKanban,
  Share2,
  Check,
  Lock
} from 'lucide-react';
import { CompanySettings, UserRole, CompanyRole, Membership, Invitation } from '@/src/types';
import { getCompanySettings, updateCompanySettings, DEFAULT_SETTINGS } from '@/src/services/settingsService';
import { seedDemoData, clearAllData } from '@/src/services/seedDataService';
import { 
  getCompanyMembers, 
  getCompanyInvitations, 
  inviteMember, 
  removeMember, 
  updateMemberRole,
  updateCompanyProfile,
  SUPERADMIN_OFFICIAL_COMPANY_ID
} from '@/src/services/saasService';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useToast } from '@/src/context/ToastContext';
import { useBrand, BRAND_PRESETS } from '@/src/context/BrandContext';
import { BrandLogo } from '@/src/components/common/BrandLogo';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { ProjectStatusManager } from '@/src/components/settings/ProjectStatusManager';
import { RoleManager } from '@/src/components/settings/RoleManager';
import { RegistrationLinksCard } from '@/src/components/common/RegistrationLinksCard';
import { LockedModuleView } from '@/src/components/common/LockedModuleView';

type SettingsTab = 'empresa' | 'registro' | 'estados' | 'equipo' | 'suscripcion' | 'perfil' | 'roles' | 'financiero' | 'datos';

export const Settings: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany, userCompanies, switchCompany, currentPlan, currentSubscription, canInviteMoreUsers, isSuperAdmin, hasAccess, refreshTenant, roles } = useTenant();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const brand = useBrand();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<SettingsTab>('empresa');
  const [previewTheme, setPreviewTheme] = useState<'dark' | 'light'>('dark');

  const [settings, setSettings] = useState<CompanySettings>(() => ({
    ...DEFAULT_SETTINGS,
    companyId: currentCompany?.id || '',
    companyName: currentCompany?.name || brand.settings.companyName || 'NOVA BUSINESS SUITE',
    nit: currentCompany?.taxId || '',
    phone: currentCompany?.phone || '',
    whatsapp: '',
    email: currentCompany?.email || '',
    address: currentCompany?.address || '',
    city: currentCompany?.city || '',
    website: currentCompany?.website || '',
    primaryColor: brand.primaryColor || '#0284C7',
    secondaryColor: brand.secondaryColor || '#06B6D4',
    sidebarColor: brand.sidebarColor || '#0B192C',
    tagline: brand.tagline || 'Suite de Control Empresarial & Financiero'
  }));

  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Team & Members state
  const [members, setMembers] = useState<Membership[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CompanyRole>('COLABORADOR');
  const [isInviting, setIsInviting] = useState(false);
  const [memberLimitInfo, setMemberLimitInfo] = useState<{ allowed: boolean; currentCount: number; maxUsers: number }>({
    allowed: true,
    currentCount: 1,
    maxUsers: 5
  });

  // Recargar configuración limpia cada vez que cambia la empresa activa (sin arrastrar campos de otra empresa)
  useEffect(() => {
    if (!currentCompany) return;
    let active = true;

    const baseFromCompany: CompanySettings = {
      ...DEFAULT_SETTINGS,
      companyId: currentCompany.id,
      companyName: currentCompany.name || '',
      nit: currentCompany.taxId || '',
      phone: currentCompany.phone || '',
      whatsapp: '',
      email: currentCompany.email || '',
      address: currentCompany.address || '',
      city: currentCompany.city || '',
      website: currentCompany.website || '',
      logo: '/logo.png',
      logoType: 'custom',
      primaryColor: '#0284C7',
      secondaryColor: '#06B6D4',
      sidebarColor: '#0B192C',
      tagline: 'Suite de Control Empresarial & Financiero'
    };

    // Reinicio inmediato para evitar mostrar datos de la empresa anterior
    setSettings(baseFromCompany);

    getCompanySettings(currentCompany.id).then(loaded => {
      if (!active) return;
      if (!loaded) return;

      // Protección contra datos cruzados de otra empresa guardados en caché/Firestore anterior
      const otherCompanies = userCompanies.filter(c => c.id !== currentCompany.id);
      const loadedNameLower = (loaded.companyName || '').trim().toLowerCase();
      const loadedEmailLower = (loaded.email || '').trim().toLowerCase();
      const isCrossContaminated = otherCompanies.some(other =>
        (loadedNameLower && other.name && loadedNameLower === other.name.trim().toLowerCase() && loadedNameLower !== (currentCompany.name || '').trim().toLowerCase()) ||
        (loadedEmailLower && other.email && loadedEmailLower === other.email.trim().toLowerCase() && loadedEmailLower !== (currentCompany.email || '').trim().toLowerCase())
      );

      if (isCrossContaminated) {
        setSettings({
          ...baseFromCompany,
          primaryColor: loaded.primaryColor || baseFromCompany.primaryColor,
          secondaryColor: loaded.secondaryColor || baseFromCompany.secondaryColor,
          sidebarColor: loaded.sidebarColor || baseFromCompany.sidebarColor,
          tagline: loaded.tagline || baseFromCompany.tagline,
          projectStatuses: loaded.projectStatuses || baseFromCompany.projectStatuses
        });
        return;
      }

      setSettings({
        ...baseFromCompany,
        ...loaded,
        companyId: currentCompany.id,
        companyName: currentCompany.name || loaded.companyName?.trim() || '',
        nit: loaded.nit || currentCompany.taxId || '',
        phone: loaded.phone || currentCompany.phone || '',
        email: loaded.email || currentCompany.email || '',
        address: loaded.address || currentCompany.address || '',
        city: loaded.city || currentCompany.city || '',
        website: loaded.website || currentCompany.website || ''
      });
    });

    loadTeam();
    return () => { active = false; };
  }, [currentCompany?.id]);

  const loadTeam = async () => {
    if (!currentCompany) return;
    const [mems, invs, limits] = await Promise.all([
      getCompanyMembers(currentCompany.id),
      getCompanyInvitations(currentCompany.id),
      canInviteMoreUsers()
    ]);
    setMembers(mems);
    setInvitations(invs);
    setMemberLimitInfo(limits);
  };

  const handleApplyPreset = async (presetId: string) => {
    await brand.applyPreset(presetId);
    const p = BRAND_PRESETS.find(x => x.id === presetId);
    if (p) {
      setSettings(prev => ({
        ...prev,
        primaryColor: p.primaryColor,
        secondaryColor: p.secondaryColor,
        sidebarColor: p.sidebarColor
      }));
      addToast(`Paleta de colores "${p.name}" activada`, 'success');
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const contactPhone = (settings.whatsapp || settings.phone || '').trim();
      const updatedSettings: CompanySettings = {
        ...settings,
        companyId: currentCompany?.id || settings.companyId,
        companyName: settings.companyName?.trim() || currentCompany?.name || 'NOVA BUSINESS SUITE',
        whatsapp: contactPhone,
        phone: contactPhone
      };
      setSettings(updatedSettings);
      await brand.updateBrand(updatedSettings);
      if (currentCompany?.id) {
        await updateCompanyProfile(currentCompany.id, {
          name: updatedSettings.companyName,
          taxId: updatedSettings.nit,
          phone: contactPhone,
          email: updatedSettings.email,
          address: updatedSettings.address,
          city: updatedSettings.city,
          website: updatedSettings.website
        });
        await refreshTenant();
      }
      addToast('Identidad visual y datos de la empresa guardados correctamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al guardar la configuración', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !currentCompany) return;

    if (!memberLimitInfo.allowed) {
      addToast(`Has alcanzado el límite de ${memberLimitInfo.maxUsers} usuarios de tu plan ${currentPlan?.name}. Mejora tu plan para agregar más colaboradores.`, 'error');
      return;
    }

    setIsInviting(true);
    try {
      await inviteMember(
        currentCompany.id,
        currentCompany.name,
        inviteEmail.trim(),
        inviteRole,
        user?.id || 'admin',
        user?.displayName || 'Administrador'
      );
      addToast(`Invitación enviada a ${inviteEmail}`, 'success');
      setInviteEmail('');
      await loadTeam();
    } catch (e: any) {
      addToast('Error al invitar: ' + (e.message || ''), 'error');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (membershipId: string) => {
    try {
      await removeMember(membershipId, user?.email || 'Admin');
      addToast('Integrante removido de la empresa', 'info');
      await loadTeam();
    } catch (e: any) {
      addToast('Error al remover integrante', 'error');
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      await seedDemoData(currentCompany?.id);
      addToast('Datos de demostración cargados exitosamente', 'success');
    } catch (err) {
      console.error(err);
      addToast('Error al cargar datos demo', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleClearData = async () => {
    try {
      await clearAllData(currentCompany?.id);
      addToast('Base de datos limpiada por completo', 'info');
    } catch (err) {
      console.error(err);
      addToast('Error al limpiar base de datos', 'error');
    } finally {
      setShowClearConfirm(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Configuración de {currentCompany?.name || 'la Empresa'}
          </h1>
          <p className="text-xs text-slate-500">
            Administra los datos comerciales, colaboradores de tu equipo, suscripción y parámetros del sistema
          </p>
        </div>

        {isSuperAdmin && (
          <button
            onClick={() => navigate('/admin')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-400/30 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-500/20 transition-colors"
          >
            <Crown className="w-4 h-4 text-amber-500" />
            Consola SuperAdmin
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-px">
        {[
          { id: 'empresa', label: 'Empresa', icon: Building2 },
          ...(isSuperAdmin ? [{ id: 'registro', label: 'Link de Registro (Nuevas Empresas)', icon: Share2 }] : []),
          { id: 'estados', label: 'Estados de Proyectos', icon: FolderKanban },
          { id: 'equipo', label: `Equipo (${members.length})`, icon: Users },
          { id: 'suscripcion', label: 'Suscripción & Plan', icon: CreditCard },
          { id: 'perfil', label: 'Mi Perfil', icon: User },
          { id: 'roles', label: 'Roles y Permisos', icon: ShieldCheck, locked: !isSuperAdmin && !hasAccess('settings-advanced') },
          { id: 'financiero', label: 'Reglas Financieras', icon: Calculator },
          ...(isSuperAdmin ? [{ id: 'datos', label: 'Datos Demo', icon: Database }] : [])
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isLocked = Boolean((tab as { locked?: boolean }).locked);
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as SettingsTab)}
              className={`flex items-center gap-2 py-3 px-4 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                isActive
                  ? isLocked
                    ? 'border-amber-500 text-amber-500'
                    : 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : isLocked
                    ? 'border-transparent text-slate-400 hover:text-amber-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {isLocked && (
                <span className="ml-0.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold flex items-center gap-0.5 border border-amber-500/30">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Ent.</span>
                </span>
              )}
              {tab.id === 'registro' && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                  Público
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* CONTENT */}
      <div>
        {/* REGISTRO TAB (Sólo visible para SuperAdmin de Plataforma) */}
        {isSuperAdmin && activeTab === 'registro' && (
          <div className="max-w-4xl animate-in fade-in duration-150">
            <RegistrationLinksCard />
          </div>
        )}

        {/* EMPRESA TAB */}
        {activeTab === 'empresa' && (
          <form onSubmit={handleSaveCompany} className="space-y-6 max-w-5xl">
            {/* Banner de contexto activo para SuperAdmin */}
            {isSuperAdmin && userCompanies.length > 0 && (
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                currentCompany?.id === SUPERADMIN_OFFICIAL_COMPANY_ID
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : 'bg-amber-500/10 border-amber-500/30'
              }`}>
                <div className="flex items-center gap-2.5 text-xs">
                  <Crown className={`w-4 h-4 shrink-0 ${
                    currentCompany?.id === SUPERADMIN_OFFICIAL_COMPANY_ID ? 'text-emerald-400' : 'text-amber-400'
                  }`} />
                  <div>
                    {currentCompany?.id === SUPERADMIN_OFFICIAL_COMPANY_ID ? (
                      <>
                        <span className="font-bold text-emerald-300">Cuenta Corporativa Oficial · Plan Enterprise Activo: </span>
                        <span className="font-extrabold text-white">{currentCompany?.name}</span>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Espacio 100% independiente y aislado de todas las empresas clientes y cuentas demo.
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="font-bold text-amber-300">Inspeccionando empresa cliente: </span>
                        <span className="font-extrabold text-white">{currentCompany?.name || 'Sin empresa'}</span>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Los cambios que guardes aquí afectarán únicamente a esta empresa cliente, no a tu cuenta NOVA SUITE.
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {currentCompany?.id !== SUPERADMIN_OFFICIAL_COMPANY_ID && (
                    <button
                      type="button"
                      onClick={() => switchCompany(SUPERADMIN_OFFICIAL_COMPANY_ID)}
                      className="px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors cursor-pointer"
                    >
                      Volver a NOVA SUITE
                    </button>
                  )}
                  {userCompanies.length > 1 && (
                    <select
                      value={currentCompany?.id || ''}
                      onChange={(e) => switchCompany(e.target.value)}
                      className="px-3 py-2 text-xs font-bold bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-hidden focus:border-blue-400 shrink-0 cursor-pointer"
                    >
                      {userCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id === SUPERADMIN_OFFICIAL_COMPANY_ID ? `★ ${c.name} (Oficial Enterprise)` : `${c.name} (${c.email})`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {/* Top Grid: Brand Identity & Colors */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Visual Identity (7 cols) */}
              <div className="lg:col-span-7 p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Identidad Visual
                    </h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      Multiplataforma
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Visualiza tu identidad corporativa y personaliza el eslogan y la apariencia que se mostrará en el menú lateral, facturas, comprobantes y reportes.
                  </p>
                </div>

                {/* Live Brand Preview Card */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950/50 p-4">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
                      <Eye className="w-3.5 h-3.5" />
                      Vista previa en vivo
                    </span>
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setPreviewTheme('dark')}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          previewTheme === 'dark'
                            ? 'bg-slate-800 text-white dark:bg-slate-700'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Barra Lateral (Oscuro)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewTheme('light')}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          previewTheme === 'light'
                            ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Factura / Cabecera (Claro)
                      </button>
                    </div>
                  </div>

                  {/* Preview Container */}
                  <div
                    className={`rounded-xl p-4 transition-all duration-300 flex items-center justify-between border ${
                      previewTheme === 'dark'
                        ? 'text-white border-white/10'
                        : 'bg-white text-slate-900 border-slate-200 shadow-sm'
                    }`}
                    style={previewTheme === 'dark' ? { backgroundColor: settings.sidebarColor || '#0B192C' } : {}}
                  >
                    <BrandLogo
                      variant="horizontal"
                      size="md"
                      theme={previewTheme === 'dark' ? 'dark' : 'light'}
                      logoUrl={settings.logo}
                      companyName={settings.companyName || 'NOVA BUSINESS SUITE'}
                      tagline={settings.tagline || 'Suite de Control Empresarial & Financiero'}
                      primaryColor={settings.primaryColor || '#0284C7'}
                      secondaryColor={settings.secondaryColor || '#06B6D4'}
                    />

                    <div className="text-right hidden sm:block">
                      <span
                        className="inline-block text-[11px] font-bold px-3 py-1 rounded-full text-white shadow-xs"
                        style={{ backgroundColor: settings.primaryColor || '#0284C7' }}
                      >
                        Color Activo
                      </span>
                    </div>
                  </div>
                </div>

                {/* Slogan / Subtitle */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Slogan o Subtítulo de la Empresa
                  </label>
                  <input
                    type="text"
                    value={settings.tagline || ''}
                    onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                    placeholder="Ej. Publicidad Gráfica & Soluciones Visuales"
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Aparece debajo del nombre en la barra de navegación y membretes de facturación.
                  </p>
                </div>
              </div>

              {/* Right Column: Palette & Color Themes (5 cols) */}
              <div className="lg:col-span-5 p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Palette className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    Colores de la Aplicación
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Ajusta los tonos principales de botones, barra lateral y acentos visuales para armonizar con tu logo.
                  </p>
                </div>

                {/* Presets Grid */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Temas Predeterminados (1 Clic)
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {BRAND_PRESETS.map((preset) => {
                      const isSelected = 
                        settings.primaryColor?.toLowerCase() === preset.primaryColor.toLowerCase() &&
                        settings.sidebarColor?.toLowerCase() === preset.sidebarColor.toLowerCase();

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset.id)}
                          className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                            isSelected
                              ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 shadow-xs ring-1 ring-blue-500'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800/40'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                                {preset.name}
                              </span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 block truncate">
                              {preset.description}
                            </span>
                          </div>

                          {/* Color Swatches */}
                          <div className="flex items-center -space-x-1 shrink-0">
                            <span
                              className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: preset.primaryColor }}
                              title="Color Primario"
                            />
                            <span
                              className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: preset.secondaryColor }}
                              title="Color Secundario"
                            />
                            <span
                              className="w-5 h-5 rounded-full border-2 border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: preset.sidebarColor }}
                              title="Barra Lateral"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Pickers */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3.5 text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 block uppercase tracking-wider text-[11px]">
                    Personalizar Colores Hexadecimales
                  </span>

                  {/* Primary Color Picker */}
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Color Primario (Botones, Acentos y Selección)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.primaryColor || '#0284C7'}
                        onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                        className="w-10 h-10 p-1 rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer bg-white dark:bg-slate-800 shrink-0"
                      />
                      <input
                        type="text"
                        value={settings.primaryColor || '#0284C7'}
                        onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Secondary Color Picker */}
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Color Secundario (Degradados de Marca)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.secondaryColor || '#06B6D4'}
                        onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                        className="w-10 h-10 p-1 rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer bg-white dark:bg-slate-800 shrink-0"
                      />
                      <input
                        type="text"
                        value={settings.secondaryColor || '#06B6D4'}
                        onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Sidebar Color Picker */}
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Color de la Barra Lateral (Sidebar)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.sidebarColor || '#0B192C'}
                        onChange={(e) => setSettings({ ...settings, sidebarColor: e.target.value })}
                        className="w-10 h-10 p-1 rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer bg-white dark:bg-slate-800 shrink-0"
                      />
                      <input
                        type="text"
                        value={settings.sidebarColor || '#0B192C'}
                        onChange={(e) => setSettings({ ...settings, sidebarColor: e.target.value })}
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Card: Commercial Company Details */}
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Datos Comerciales y Facturación
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Esta información legal y de contacto se refleja en cotizaciones, facturas, recibos y reportes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre Comercial / Razón Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.companyName}
                    onChange={e => setSettings({ ...settings, companyName: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    NIT / Identificación Tributaria
                  </label>
                  <input
                    type="text"
                    value={settings.nit || ''}
                    onChange={e => setSettings({ ...settings, nit: e.target.value })}
                    placeholder="Ej. 901.458.789-2"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    WhatsApp Comercial
                  </label>
                  <input
                    type="text"
                    value={settings.whatsapp || settings.phone || ''}
                    onChange={e => setSettings({ ...settings, whatsapp: e.target.value, phone: e.target.value })}
                    placeholder="Ej. +57 300 123 4567"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={settings.email || ''}
                    onChange={e => setSettings({ ...settings, email: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Dirección Física
                  </label>
                  <input
                    type="text"
                    value={settings.address || ''}
                    onChange={e => setSettings({ ...settings, address: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ciudad y País
                  </label>
                  <input
                    type="text"
                    value={settings.city || ''}
                    onChange={e => setSettings({ ...settings, city: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sitio Web Oficial
                  </label>
                  <input
                    type="text"
                    value={settings.website || ''}
                    onChange={e => setSettings({ ...settings, website: e.target.value })}
                    placeholder="https://tuempresa.com"
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Moneda Principal
                  </label>
                  <input
                    type="text"
                    value={settings.currency || 'COP'}
                    disabled
                    className="w-full px-3.5 py-2 text-sm bg-slate-100 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-500 dark:text-slate-400 font-mono"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{ backgroundColor: settings.primaryColor || '#0284C7' }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white rounded-xl shadow-md hover:brightness-110 active:brightness-95 disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {isSaving ? 'Guardando...' : 'Guardar Identidad y Datos'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* ESTADOS DE PROYECTOS TAB */}
        {activeTab === 'estados' && (
          <div className="max-w-5xl animate-in fade-in duration-150">
            <ProjectStatusManager />
          </div>
        )}

        {/* EQUIPO & MIEMBROS TAB */}
        {activeTab === 'equipo' && (
          <div className="space-y-6 max-w-4xl">
            {/* Invite Form */}
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-blue-600" />
                    Invitar Colaborador a {currentCompany?.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Asigna roles según las responsabilidades de cada miembro en tu equipo
                  </p>
                </div>
                <div className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                  {memberLimitInfo.currentCount} de {memberLimitInfo.maxUsers} usuarios usados
                </div>
              </div>

              {!memberLimitInfo.allowed && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                  <span>Has alcanzado el límite máximo de {memberLimitInfo.maxUsers} usuarios de tu plan <strong>{currentPlan?.name}</strong>.</span>
                  <button
                    onClick={() => navigate('/plans')}
                    className="font-bold underline ml-2 shrink-0"
                  >
                    Mejorar Plan
                  </button>
                </div>
              )}

              <form onSubmit={handleInviteUser} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="email"
                    required
                    placeholder="correo@empleado.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    disabled={!memberLimitInfo.allowed || isInviting}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as CompanyRole)}
                    disabled={!memberLimitInfo.allowed || isInviting}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {roles.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={!memberLimitInfo.allowed || isInviting || !inviteEmail.trim()}
                    className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    {isInviting ? 'Enviando...' : 'Enviar Invitación'}
                  </button>
                </div>
              </form>
            </div>

            {/* Members Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Integrantes Activos ({members.length})
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-400 font-bold uppercase">
                    <tr>
                      <th className="py-3 px-4">Usuario</th>
                      <th className="py-3 px-4">Rol Asignado</th>
                      <th className="py-3 px-4">Incorporación</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {members.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {m.displayName || m.email}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {m.email}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              style={{ backgroundColor: roles.find(r => r.id === m.role)?.color || '#2563EB' }}
                              className="w-2.5 h-2.5 rounded-full shrink-0 shadow-2xs"
                            />
                            {m.uid === user?.id ? (
                              <span 
                                style={{ 
                                  backgroundColor: (roles.find(r => r.id === m.role)?.color || '#2563EB') + '15',
                                  color: roles.find(r => r.id === m.role)?.color || '#2563EB'
                                }}
                                className="px-2 py-0.5 rounded-md text-[10px] font-bold border border-current"
                              >
                                {roles.find(r => r.id === m.role)?.name || m.role}
                              </span>
                            ) : (
                              <select
                                value={m.role}
                                onChange={async (e) => {
                                  const newR = e.target.value as CompanyRole;
                                  try {
                                    await updateMemberRole(m.id, newR, user?.email || 'Admin');
                                    setMembers(prev => prev.map(mem => mem.id === m.id ? { ...mem, role: newR } : mem));
                                    addToast(`Rol actualizado a ${roles.find(r => r.id === newR)?.name || newR}`, 'success');
                                  } catch {
                                    addToast('Error al actualizar el rol', 'error');
                                  }
                                }}
                                className="text-xs py-1 px-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium cursor-pointer"
                              >
                                {roles.map(r => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-500">
                          {new Date(m.joinedAt).toLocaleDateString('es-CO')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {m.uid !== user?.id && (
                            <button
                              onClick={() => handleRemoveMember(m.id)}
                              className="text-rose-600 hover:text-rose-700 text-xs font-semibold"
                            >
                              Remover
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUSCRIPCION & PLAN TAB */}
        {activeTab === 'suscripcion' && (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6 max-w-3xl">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Suscripción de {currentCompany?.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Plan activo y capacidad operativa contratada
                </p>
              </div>

              <button
                onClick={() => navigate('/plans')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all"
              >
                <Zap className="w-4 h-4 text-amber-300" />
                Ver Todos los Planes
              </button>
            </div>

            {/* Active Plan Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-[#0A1F44] to-[#0A265E] text-white space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-blue-300 uppercase">
                    Plan Activo
                  </span>
                  <h2 className="text-2xl font-extrabold mt-1">
                    {currentPlan?.name || 'NOVA Business'}
                  </h2>
                  <p className="text-xs text-blue-200 mt-1">
                    {currentPlan?.description}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  {currentSubscription?.status || 'Activa'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/10 text-xs">
                <div>
                  <span className="text-blue-300 block text-[11px]">Tarifa mensual:</span>
                  <strong className="text-sm font-mono">${currentPlan?.priceMonthly.toLocaleString('es-CO')} COP</strong>
                </div>
                <div>
                  <span className="text-blue-300 block text-[11px]">Límite de usuarios:</span>
                  <strong className="text-sm font-mono">{currentPlan?.maxUsers} usuarios</strong>
                </div>
                <div>
                  <span className="text-blue-300 block text-[11px]">Periodo actual hasta:</span>
                  <strong className="text-sm font-mono">
                    {currentSubscription?.currentPeriodEnd ? new Date(currentSubscription.currentPeriodEnd).toLocaleDateString('es-CO') : '30 días'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Included features */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Beneficios incluidos en tu plan:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                {currentPlan?.features.map((feat, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Public Registration Links (Exclusivo para SuperAdmin de Plataforma) */}
            {isSuperAdmin && (
              <div className="pt-2">
                <RegistrationLinksCard />
              </div>
            )}
          </div>
        )}

        {/* PERFIL TAB */}
        {activeTab === 'perfil' && (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6 max-w-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Perfil del Administrador
            </h3>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-md shadow-blue-600/30">
                AD
              </div>
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-base">
                  {user?.displayName || 'Administrador'}
                </h4>
                <p className="text-xs text-slate-500 font-mono">
                  {user?.email || 'admin@novabusiness.com'}
                </p>
                <div className="flex gap-2 mt-1">
                  <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-md bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    {user?.role || 'ADMINISTRADOR'}
                  </span>
                  {isSuperAdmin && (
                    <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      SUPERADMIN
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Apariencia del Sistema
              </h4>
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                    Modo Oscuro / Claro
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Tema actual: {theme === 'dark' ? 'Oscuro 🌙' : 'Claro ☀️'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xs text-slate-800 dark:text-slate-200 hover:bg-slate-50"
                >
                  Alternar Tema
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ROLES TAB */}
        {activeTab === 'roles' && (
          <div className="max-w-5xl animate-in fade-in duration-150">
            {isSuperAdmin || hasAccess('settings-advanced') ? (
              <RoleManager />
            ) : (
              <LockedModuleView moduleId="settings-advanced" currentPlan={currentPlan} />
            )}
          </div>
        )}

        {/* REGLAS FINANCIERAS TAB */}
        {activeTab === 'financiero' && (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6 max-w-3xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Reglas y Fórmulas de Negocio Aplicadas
              </h3>
              <p className="text-xs text-slate-500">
                Garantizan consistencia matemática en todo el sistema
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Cálculo de Ganancia
                </span>
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                  GANANCIA = VALOR FACTURADO - COSTOS
                </p>
                <p className="text-[11px] text-slate-500">
                  La ganancia no depende del dinero recibido en abonos, sino del valor comercial pactado menos los costos directos asignados.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Margen de Ganancia
                </span>
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                  MARGEN = (GANANCIA / VALOR FACTURADO) × 100
                </p>
                <p className="text-[11px] text-slate-500">
                  Calculado en porcentaje con un decimal para control de rentabilidad por línea de negocio.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Saldo Pendiente
                </span>
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                  SALDO = VALOR FACTURADO - TOTAL ABONOS
                </p>
                <p className="text-[11px] text-slate-500">
                  Monto restante por cobrar al cliente. Cuando el saldo llega a $0, la factura se marca automáticamente como PAGADA.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Moneda y Formato
                </span>
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-800">
                  COP ($ 1.500.000) - Sin decimales
                </p>
                <p className="text-[11px] text-slate-500">
                  Configurado para Colombia con separador de miles por puntos y fechas bajo estándar DD/MM/YYYY.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* DATOS DEMO TAB (Exclusivo SuperAdmin) */}
        {isSuperAdmin && activeTab === 'datos' && (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs space-y-6 max-w-2xl">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Gestión de Datos de Demostración
              </h3>
              <p className="text-xs text-slate-500">
                Puebla o limpia los datos de Firestore de {currentCompany?.name} fácilmente para pruebas
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Poblar con Datos de Ejemplo
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Crea proyectos de prueba, clientes corporativos, facturas y abonos para visualizar todas las gráficas y reportes.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={handleSeed}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors shrink-0 disabled:opacity-50"
                >
                  {isSeeding ? 'Cargando...' : 'Cargar Datos Demo'}
                </button>
              </div>

              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">
                    Limpiar Datos de esta Empresa
                  </h4>
                  <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                    Elimina los proyectos, facturas, clientes, pagos y costos de {currentCompany?.name}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-2xs transition-colors shrink-0"
                >
                  Limpiar Todo
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={showClearConfirm}
        title="¿Limpiar datos de esta empresa?"
        message={`Esta acción eliminará todos los registros de ${currentCompany?.name} en Firestore de forma permanente. ¿Deseas continuar?`}
        confirmLabel="Sí, limpiar todo"
        isDestructive
        onConfirm={handleClearData}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
};
