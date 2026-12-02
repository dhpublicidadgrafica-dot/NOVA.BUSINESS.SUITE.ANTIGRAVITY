import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  Crown,
  LayoutDashboard, 
  Building2, 
  UserCheck, 
  Layers, 
  CreditCard, 
  ShoppingBag, 
  DollarSign, 
  Clock, 
  Receipt, 
  PieChart, 
  BarChart3, 
  ShieldCheck, 
  Activity, 
  Sliders, 
  ArrowLeft, 
  LogOut, 
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';

interface SuperAdminSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SuperAdminSidebar: React.FC<SuperAdminSidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navGroups = [
    {
      group: 'Visión General',
      items: [
        { label: 'Dashboard Global', icon: LayoutDashboard, path: '/admin/dashboard' },
        { label: 'Registro de Auditoría', icon: Activity, path: '/admin/audit' }
      ]
    },
    {
      group: 'Gestión de Inquilinos',
      items: [
        { label: 'Empresas Registradas', icon: Building2, path: '/admin/companies' },
        { label: 'Solicitudes y Aprobación', icon: UserCheck, path: '/admin/requests' },
        { label: 'Planes Comerciales', icon: Layers, path: '/admin/plans' },
        { label: 'Suscripciones', icon: CreditCard, path: '/admin/subscriptions' }
      ]
    },
    {
      group: 'Finanzas Plataforma NOVA',
      items: [
        { label: 'Ventas de NOVA', icon: ShoppingBag, path: '/admin/sales' },
        { label: 'Pagos Recibidos', icon: DollarSign, path: '/admin/payments' },
        { label: 'Cartera y Pendientes', icon: Clock, path: '/admin/portfolio' },
        { label: 'Facturación Plataforma', icon: Receipt, path: '/admin/invoices' },
        { label: 'Ingresos y Gastos NOVA', icon: PieChart, path: '/admin/finances' },
        { label: 'Balance y Reportes', icon: BarChart3, path: '/admin/balance' }
      ]
    },
    {
      group: 'Seguridad y Sistema',
      items: [
        { label: 'Usuarios y Permisos', icon: ShieldCheck, path: '/admin/users' },
        { label: 'Configuración General', icon: Sliders, path: '/admin/settings' }
      ]
    }
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        style={{ backgroundColor: '#07112B' }}
        className={`fixed top-0 bottom-0 left-0 z-40 text-slate-200 border-r border-[#186FFF]/20 flex flex-col transition-all duration-300 ease-in-out ${
          isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#186FFF]/20 bg-[#0A1D43]/60">
          <div className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-[#186FFF]/30 p-1 flex items-center justify-center shrink-0 shadow-sm shadow-[#186FFF]/20 overflow-hidden">
              <img
                src="/logo.png"
                alt="NOVA Platform Logo"
                className="w-full h-full object-contain"
              />
            </div>

            {(!isCollapsed || isMobileOpen) && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-sm text-white tracking-tight">NOVA</span>
                  <span className="text-[10px] font-bold text-[#1CD3FF] uppercase tracking-wider">SuperAdmin</span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">Consola Central Plataforma</p>
              </div>
            )}
          </div>

          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 shrink-0 ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Switch Button back to Company Tenant */}
        <div className="p-3 border-b border-white/5 bg-[#0A1D43]/40">
          <button
            onClick={() => {
              onCloseMobile();
              navigate('/dashboard');
            }}
            className={`w-full py-2 px-3 rounded-xl bg-[#186FFF]/15 hover:bg-[#186FFF]/25 text-[#1CD3FF] border border-[#186FFF]/30 text-xs font-bold transition-all flex items-center gap-2 ${
              isCollapsed && !isMobileOpen ? 'justify-center' : 'justify-start'
            }`}
            title="Volver al Panel de Empresa (Tenant Workspace)"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            {(!isCollapsed || isMobileOpen) && (
              <span className="truncate">Volver a mi Empresa</span>
            )}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {navGroups.map((grp) => (
            <div key={grp.group} className="space-y-1">
              {(!isCollapsed || isMobileOpen) && (
                <div className="px-3 pt-1 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {grp.group}
                </div>
              )}
              {grp.items.map((item) => {
                const Icon = item.icon;
                const isExact = location.pathname === item.path;
                const isIndexDashboard = item.path === '/admin/dashboard' && location.pathname === '/admin';
                const isActive = isExact || isIndexDashboard;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={onCloseMobile}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group relative ${
                      isActive
                        ? 'bg-gradient-to-r from-[#186FFF] to-[#186FFF]/80 text-white shadow-sm shadow-[#186FFF]/30 font-bold'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-white' : 'text-[#1CD3FF]/80 group-hover:text-[#1CD3FF]'
                    }`} />
                    {(!isCollapsed || isMobileOpen) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer with SuperAdmin Profile & Logout */}
        <div className="p-3 border-t border-[#186FFF]/20 bg-[#0A1D43]/80">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#8F50FF] to-[#186FFF] flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm">
              SA
            </div>
            {(!isCollapsed || isMobileOpen) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">
                  {user?.displayName || 'Super Administrador'}
                </p>
                <p className="text-[10px] text-[#1CD3FF] truncate">
                  {user?.email || 'admin@novasuite.com'}
                </p>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors shrink-0"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Desktop Collapse Toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex mt-2 w-full items-center justify-center gap-2 py-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 rounded-lg transition-colors"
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
        </div>
      </aside>
    </>
  );
};
