import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Sun, Moon, ArrowLeft, Shield, Sparkles } from 'lucide-react';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';

interface SuperAdminHeaderProps {
  onOpenMobileSidebar: () => void;
}

export const SuperAdminHeader: React.FC<SuperAdminHeaderProps> = ({
  onOpenMobileSidebar
}) => {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const getPageTitle = (path: string) => {
    switch (path) {
      case '/admin':
      case '/admin/dashboard':
        return 'Dashboard Global';
      case '/admin/companies':
        return 'Empresas Registradas';
      case '/admin/requests':
        return 'Solicitudes de Aprobación';
      case '/admin/plans':
        return 'Planes y Precios Comerciales';
      case '/admin/subscriptions':
        return 'Control de Suscripciones';
      case '/admin/sales':
        return 'Ventas de la Plataforma NOVA';
      case '/admin/payments':
        return 'Pagos Recibidos';
      case '/admin/portfolio':
        return 'Cartera y Cuentas por Cobrar';
      case '/admin/invoices':
        return 'Facturación de Licencias';
      case '/admin/finances':
        return 'Ingresos y Gastos de NOVA';
      case '/admin/balance':
        return 'Balance Financiero de Plataforma';
      case '/admin/users':
        return 'Usuarios Administrativos y Roles';
      case '/admin/audit':
        return 'Registro de Auditoría';
      case '/admin/settings':
        return 'Configuración General de la Plataforma';
      default:
        return 'Administración Central';
    }
  };

  const title = getPageTitle(location.pathname);

  return (
    <header className="h-16 px-4 sm:px-6 bg-[#07112B] border-b border-[#186FFF]/20 flex items-center justify-between sticky top-0 z-30 text-white">
      {/* Zone 1: Mobile toggle & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          aria-label="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Brand symbol on mobile */}
        <div className="lg:hidden shrink-0 w-7 h-7 rounded-lg overflow-hidden bg-white p-0.5 border border-white/20">
          <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
              {title}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#186FFF]/20 text-[#1CD3FF] border border-[#186FFF]/30 shrink-0">
              <Shield className="w-3 h-3 text-[#1CD3FF]" />
              SuperAdmin
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>NOVA Platform</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{user?.email}</span>
          </div>
        </div>
      </div>

      {/* Zone 3: Return to company workspace + Theme toggle */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          onClick={() => navigate('/dashboard')}
          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#186FFF] to-[#8F50FF] hover:opacity-90 text-white text-xs font-bold transition-all shadow-sm shadow-[#186FFF]/30 flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Volver a mi Empresa</span>
          <span className="sm:hidden">Empresa</span>
        </button>

        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-label="Alternar tema"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-300" />
          ) : (
            <Moon className="w-4 h-4 text-slate-300" />
          )}
        </button>
      </div>
    </header>
  );
};
