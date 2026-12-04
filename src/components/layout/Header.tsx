import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, Sun, Moon, Bell, Building2, ChevronDown, Check, Plus, Share2 } from 'lucide-react';
import { useTheme } from '@/src/context/ThemeContext';
import { useBrand } from '@/src/context/BrandContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { BrandLogo } from '@/src/components/common/BrandLogo';
import { SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';

interface HeaderProps {
  onOpenMobileSidebar: () => void;
  onOpenSearch: () => void;
  onOpenAlerts: () => void;
  alertsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileSidebar,
  onOpenSearch,
  onOpenAlerts,
  alertsCount
}) => {
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const { isSuperAdmin, currentCompany, userCompanies, switchCompany } = useTenant();
  const brand = useBrand();
  const navigate = useNavigate();
  const location = useLocation();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setWorkspaceOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Compute breadcrumb title
  const getPageTitle = (path: string) => {
    if (path.startsWith('/projects/')) return 'Detalle del Proyecto';
    if (path.startsWith('/clients/')) return 'Perfil del Cliente';
    switch (path) {
      case '/dashboard': return 'Dashboard General';
      case '/projects': return 'Gestión de Proyectos';
      case '/sales': return 'Módulo de Ventas';
      case '/clients': return 'Directorio de Clientes';
      case '/invoices': return 'Módulo de Facturación';
      case '/payments': return 'Gestión de Pagos y Abonos';
      case '/expenses': return 'Control de Costos y Gastos';
      case '/monthly-expenses': return 'Gastos Mensuales Operativos';
      case '/inventory': return 'Control de Inventario y Existencias';
      case '/balance': return 'Balance Financiero Mensual';
      case '/reports': return 'Centro de Reportes y Análisis';
      case '/settings': return 'Configuración de la Empresa';
      default: return brand.companyName;
    }
  };

  const title = getPageTitle(location.pathname);

  return (
    <header className="h-16 px-3 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between sticky top-0 z-30 transition-colors">
      {/* Left zone: Mobile trigger + Breadcrumb / Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          aria-label="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Brand symbol on mobile */}
        <div className="lg:hidden shrink-0">
          <BrandLogo
            variant="symbol"
            size="xs"
            logoUrl={brand.logoUrl}
            companyName={brand.companyName}
            primaryColor={brand.primaryColor}
            secondaryColor={brand.secondaryColor}
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {title}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0" title="Sincronizado en tiempo real">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="hidden sm:inline">En vivo</span>
            </span>
          </div>
          <p className="hidden md:block text-[11px] text-slate-500 dark:text-slate-400">
            {brand.companyName} · {brand.tagline}
          </p>
        </div>
      </div>

      {/* Right zone: Workspace Switcher + Global Search + Theme Toggle + Alerts */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Workspace Switcher (visible para SuperAdmin o usuarios con múltiples empresas) */}
        {(isSuperAdmin || userCompanies.length > 1) && userCompanies.length > 0 && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setWorkspaceOpen(prev => !prev)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer max-w-[200px]"
              title="Cambiar espacio de trabajo (Empresa)"
            >
              <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span className="truncate">{currentCompany?.name || 'Empresa'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {workspaceOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  Cambiar Empresa Activa
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {userCompanies.map((comp) => {
                    const isSelected = comp.id === currentCompany?.id;
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={async () => {
                          setWorkspaceOpen(false);
                          if (!isSelected) {
                            await switchCompany(comp.id);
                            addToast(`Cambiado a ${comp.name}`, 'info');
                          }
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate flex items-center gap-1.5">
                            <span>{comp.name}</span>
                            {comp.id === SUPERADMIN_OFFICIAL_COMPANY_ID && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-500 font-bold shrink-0">
                                Oficial
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{comp.email}</div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Link de Registro button (Exclusivo para SuperAdmin) */}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}/#/register`;
              navigator.clipboard.writeText(url);
              addToast('¡Link de registro de empresas copiado al portapapeles!', 'success');
            }}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer"
            title="Copiar link público para invitar o registrar empresas"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Link Registro</span>
          </button>
        )}

        {/* Search trigger */}
        <button
          onClick={onOpenSearch}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/60 dark:border-slate-700/50 text-xs transition-colors"
        >
          <Search className="w-4 h-4" />
          <span className="hidden md:inline-block">Buscar proyectos, clientes...</span>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-400">
            ⌘K
          </kbd>
        </button>

        {/* Alerts / Notifications trigger */}
        <button
          onClick={onOpenAlerts}
          className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Ver alertas del sistema"
        >
          <Bell className="w-5 h-5" />
          {alertsCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center animate-pulse">
              {alertsCount > 9 ? '9+' : alertsCount}
            </span>
          )}
        </button>

        {/* Dark / Light Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label="Alternar modo oscuro"
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5 text-slate-700" />
          )}
        </button>
      </div>
    </header>
  );
};
