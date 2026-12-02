import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  Home, 
  FolderKanban, 
  Users, 
  Receipt, 
  CreditCard, 
  Coins, 
  Scale, 
  BarChart3, 
  Settings, 
  LogOut, 
  ChevronLeft, 
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  CalendarClock,
  Boxes,
  Lock,
  X,
  Crown,
  ShoppingBag
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useBrand } from '@/src/context/BrandContext';
import { BrandLogo } from '@/src/components/common/BrandLogo';
import { getInventoryPlanPermissions } from '@/src/services/saasService';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile
}) => {
  const { user, logout } = useAuth();
  const { currentPlan, hasAccess, hasModulePermission, currentRoleConfig, isSuperAdmin } = useTenant();
  const brand = useBrand();
  const navigate = useNavigate();
  const location = useLocation();

  const permissions = getInventoryPlanPermissions(currentPlan?.planId);

  const isInventoryRoute = location.pathname.startsWith('/inventory');
  const [isInventoryExpanded, setIsInventoryExpanded] = useState(isInventoryRoute);

  useEffect(() => {
    if (isInventoryRoute) {
      setIsInventoryExpanded(true);
    }
  }, [isInventoryRoute]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const inventorySubmenu = [
    { label: 'Resumen de inventario', tabId: 'resumen', path: '/inventory?tab=resumen' },
    { label: 'Productos', tabId: 'productos', path: '/inventory?tab=productos' },
    { label: 'Categorías', tabId: 'categorias', path: '/inventory?tab=categorias' },
    { label: 'Movimientos', tabId: 'movimientos', path: '/inventory?tab=movimientos' },
    { label: 'Compras', tabId: 'compras', path: '/inventory?tab=compras', requiresPlan: permissions.allowPurchases ? undefined : 'business' },
    { label: 'Proveedores', tabId: 'proveedores', path: '/inventory?tab=proveedores', requiresPlan: permissions.allowSuppliers ? undefined : 'business' },
    { label: 'Bodegas y ubicaciones', tabId: 'bodegas', path: '/inventory?tab=bodegas', requiresPlan: permissions.allowMultiWarehouse ? undefined : 'enterprise' },
    { label: 'Reportes de inventario', tabId: 'reportes', path: '/inventory?tab=reportes', requiresPlan: permissions.allowValuationReports ? undefined : 'business' },
  ];

  const navItems = [
    { label: 'Dashboard', icon: Home, path: '/dashboard', moduleId: 'dashboard' as const },
    { label: 'Proyectos', icon: FolderKanban, path: '/projects', moduleId: 'projects' as const },
    { label: 'Ventas', icon: ShoppingBag, path: '/sales', moduleId: 'sales' as const },
    { label: 'Clientes', icon: Users, path: '/clients', moduleId: 'clients' as const },
    { label: 'Inventario', icon: Boxes, path: '/inventory', hasSubmenu: true, moduleId: 'inventory' as const },
    { label: 'Facturación', icon: Receipt, path: '/invoices', moduleId: 'invoices' as const },
    { label: 'Pagos / Abonos', icon: CreditCard, path: '/payments', moduleId: 'payments' as const },
    { label: 'Costos proyectos', icon: Coins, path: '/expenses', moduleId: 'expenses' as const },
    { label: 'Gastos mensuales', icon: CalendarClock, path: '/monthly-expenses', moduleId: 'monthly-expenses' as const },
    { label: 'Balance', icon: Scale, path: '/balance', moduleId: 'balance' as const },
    { label: 'Reportes', icon: BarChart3, path: '/reports', moduleId: 'reports' as const },
    { label: 'Configuración', icon: Settings, path: '/settings', moduleId: 'settings' as const },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-2xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        style={{ backgroundColor: brand.sidebarColor || '#0B192C' }}
        className={`fixed top-0 bottom-0 left-0 z-40 text-slate-200 border-r border-white/10 flex flex-col transition-all duration-300 ease-in-out ${
          isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2 overflow-hidden flex-1 min-w-0">
            {isCollapsed && !isMobileOpen ? (
              <BrandLogo
                variant="symbol"
                size="sm"
                logoUrl={brand.logoUrl}
                companyName={brand.companyName}
                primaryColor={brand.primaryColor}
                secondaryColor={brand.secondaryColor}
              />
            ) : (
              <BrandLogo
                variant="horizontal"
                size="sm"
                theme="dark"
                logoUrl={brand.logoUrl}
                companyName={brand.companyName}
                tagline={brand.tagline}
                primaryColor={brand.primaryColor}
                secondaryColor={brand.secondaryColor}
              />
            )}
          </div>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 shrink-0 ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const hasSub = item.hasSubmenu;
            const isItemActive = location.pathname.startsWith(item.path);
            const isUnlocked = isSuperAdmin || hasAccess(item.moduleId);
            const isEnterpriseModule = 
              item.moduleId === 'expenses' || 
              item.moduleId === 'balance' || 
              item.moduleId === 'reports';
            const planBadge = isEnterpriseModule ? 'Ent.' : 'Biz';

            if (hasSub) {
              return (
                <div key={item.path} className="space-y-1">
                  <div
                    className={`flex items-center justify-between rounded-lg transition-all duration-150 group relative ${
                      isItemActive
                        ? isUnlocked 
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-500/40 shadow-sm'
                        : isUnlocked
                          ? 'text-slate-300 hover:text-white hover:bg-white/5'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-80'
                    }`}
                  >
                    <NavLink
                      to={item.path}
                      onClick={onCloseMobile}
                      className="flex-1 flex items-center justify-between px-3 py-2.5 text-xs font-semibold"
                      title={isCollapsed ? `${item.label}${!isUnlocked ? ' (Bloqueado)' : ''}` : undefined}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-5 h-5 shrink-0 transition-colors ${
                          isUnlocked 
                            ? 'text-blue-300 group-hover:text-white' 
                            : 'text-slate-500 group-hover:text-amber-400'
                        }`} />
                        {(!isCollapsed || isMobileOpen) && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </div>

                      {!isUnlocked && (!isCollapsed || isMobileOpen) && (
                        <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold flex items-center gap-1 shrink-0 border border-amber-500/30">
                          <Lock className="w-2.5 h-2.5 text-amber-400" />
                          <span>Biz</span>
                        </span>
                      )}
                    </NavLink>

                    {isUnlocked && (!isCollapsed || isMobileOpen) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setIsInventoryExpanded(prev => !prev);
                        }}
                        className="p-2 text-slate-400 hover:text-white transition-colors"
                        title={isInventoryExpanded ? 'Contraer submenú' : 'Expandir submenú'}
                      >
                        {isInventoryExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Nested Submenu */}
                  {isUnlocked && hasSub && isInventoryExpanded && (!isCollapsed || isMobileOpen) && (
                    <div className="ml-5 pl-3 border-l border-[#1d3d7a] py-1 space-y-0.5 animate-in fade-in duration-150">
                      {inventorySubmenu.map((sub) => {
                        const currentTab = new URLSearchParams(location.search).get('tab') || 'resumen';
                        const isSubActive = location.pathname === '/inventory' && currentTab === sub.tabId;

                        return (
                          <NavLink
                            key={sub.tabId}
                            to={sub.path}
                            onClick={onCloseMobile}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                              isSubActive
                                ? 'bg-blue-500/25 text-blue-200 font-bold border border-blue-400/30'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  isSubActive ? 'bg-blue-400' : 'bg-slate-500'
                                }`}
                              />
                              <span className="truncate">{sub.label}</span>
                            </div>
                            {sub.requiresPlan && (
                              <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold flex items-center gap-0.5 shrink-0">
                                <Lock className="w-2.5 h-2.5" />
                                {sub.requiresPlan === 'enterprise' ? 'Ent.' : 'Biz'}
                              </span>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 group relative ${
                    isActive
                      ? isUnlocked 
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-500/40 shadow-sm'
                      : isUnlocked
                        ? 'text-slate-300 hover:text-white hover:bg-white/5'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-80'
                  }`
                }
                title={isCollapsed ? `${item.label}${!isUnlocked ? ' (Bloqueado)' : ''}` : undefined}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-5 h-5 shrink-0 transition-colors ${
                    isUnlocked 
                      ? 'text-blue-300 group-hover:text-white' 
                      : 'text-slate-500 group-hover:text-amber-400'
                  }`} />
                  {(!isCollapsed || isMobileOpen) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </div>

                {!isUnlocked && (!isCollapsed || isMobileOpen) && (
                  <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold flex items-center gap-1 shrink-0 border border-amber-500/30">
                    <Lock className="w-2.5 h-2.5 text-amber-400" />
                    <span>{planBadge}</span>
                  </span>
                )}
              </NavLink>
            );
          })}

          {/* Consola Máster SuperAdmin (visible exclusivamente para SuperAdmin autenticado) */}
          {isSuperAdmin && (
            <div className="pt-2 mt-2 border-t border-white/10">
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 font-extrabold shadow-md shadow-amber-400/30'
                      : 'bg-amber-400/15 text-amber-300 hover:bg-amber-400/25 border border-amber-400/30'
                  }`
                }
                title={isCollapsed ? 'Consola SuperAdmin' : undefined}
              >
                <Crown className="w-5 h-5 shrink-0 text-amber-300" />
                {(!isCollapsed || isMobileOpen) && (
                  <div className="flex items-center justify-between flex-1 min-w-0">
                    <span className="truncate">Consola SuperAdmin</span>
                  </div>
                )}
              </NavLink>
            </div>
          )}
        </nav>

        {/* User Role Footer & Logout */}
        <div className="p-3 border-t border-[#173266] bg-[#071633]">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
            <div 
              style={{ backgroundColor: currentRoleConfig?.color || '#2563EB' }}
              className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs"
            >
              {user?.displayName ? user.displayName.slice(0, 2).toUpperCase() : 'AD'}
            </div>
            {(!isCollapsed || isMobileOpen) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">
                  {user?.displayName || 'Administrador'}
                </p>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-300 font-medium">
                  <span
                    style={{ backgroundColor: currentRoleConfig?.color || '#2563EB' }}
                    className="w-2 h-2 rounded-full shrink-0"
                  />
                  <span className="truncate">{currentRoleConfig?.name || 'Administrador'}</span>
                </div>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-md transition-colors shrink-0"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Desktop Collapse/Expand Toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex mt-2 w-full items-center justify-center gap-2 py-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-md transition-colors"
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Contraer menú</span>
              </>
            )}
          </button>

          {/* Powered by NOVA BUSINESS SUITE (Co-Branding Fijo) */}
          <div
            className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-center gap-2"
            title="Powered by NOVA BUSINESS SUITE"
          >
            <img
              src="/logo.png"
              alt="NOVA"
              className="w-4 h-4 rounded object-contain opacity-90 shrink-0"
            />
            {(!isCollapsed || isMobileOpen) && (
              <div className="flex items-center gap-1 text-[10px] leading-none truncate">
                <span className="text-slate-400 font-medium">Powered by</span>
                <span className="font-extrabold tracking-wide bg-gradient-to-r from-[#1CD3FF] to-[#186FFF] bg-clip-text text-transparent">
                  NOVA SUITE
                </span>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
