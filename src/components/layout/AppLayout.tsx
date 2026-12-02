import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation, Link } from 'react-router-dom';
import { Home, FolderKanban, CalendarClock, Scale, Menu, Clock, Zap } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { GlobalSearchModal } from '@/src/components/common/GlobalSearchModal';
import { AlertsDrawer } from '@/src/components/common/AlertsDrawer';
import { TrialExpiredNotice } from '@/src/components/common/TrialExpiredNotice';
import { useTenant } from '@/src/context/TenantContext';
import { subscribeToProjects } from '@/src/services/projectsService';
import { subscribeToClients } from '@/src/services/clientsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { subscribeToPayments } from '@/src/services/paymentsService';
import { subscribeToProducts } from '@/src/services/inventoryService';
import { Project, Client, Invoice, Payment, InventoryProduct } from '@/src/types';

export const AppLayout: React.FC = () => {
  const { isTrialExpired, daysRemainingInTrial, currentSubscription, isSuperAdmin, currentCompany } = useTenant();
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);

  // Global cache for instant search & alerts
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [products, setProducts] = useState<InventoryProduct[]>([]);

  useEffect(() => {
    const unsubProj = subscribeToProjects(setProjects);
    const unsubCli = subscribeToClients(setClients);
    const unsubInv = subscribeToInvoices(setInvoices);
    const unsubPay = subscribeToPayments(setPayments);
    const unsubProd = subscribeToProducts(setProducts);

    return () => {
      unsubProj();
      unsubCli();
      unsubInv();
      unsubPay();
      unsubProd();
    };
  }, []);

  // Compute alerts count
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const nextWeek = new Date(today.getTime() + 7 * 86400000);

  const overdueInvoicesCount = invoices.filter(inv => {
    if (inv.balance <= 0) return false;
    const due = new Date(inv.dueDate.includes('T') ? inv.dueDate : `${inv.dueDate}T23:59:59`);
    return due < today;
  }).length;

  const soonDueInvoicesCount = invoices.filter(inv => {
    if (inv.balance <= 0) return false;
    const due = new Date(inv.dueDate.includes('T') ? inv.dueDate : `${inv.dueDate}T23:59:59`);
    return due >= today && due <= nextWeek;
  }).length;

  const delayedProjectsCount = projects.filter(p => {
    if (p.status === 'TERMINADO' || p.status === 'ENTREGADO' || p.status === 'CANCELADO') return false;
    if (!p.deliveryDate) return false;
    const d = new Date(p.deliveryDate.includes('T') ? p.deliveryDate : `${p.deliveryDate}T23:59:59`);
    return d < today;
  }).length;

  const lowStockCount = products.filter(p => p.status === 'ACTIVO' && p.currentStock <= p.minStock).length;

  const totalAlertsCount = overdueInvoicesCount + soonDueInvoicesCount + delayedProjectsCount + lowStockCount;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans transition-colors">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(prev => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${
          isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <Header
          onOpenMobileSidebar={() => setIsMobileOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenAlerts={() => setIsAlertsOpen(true)}
          alertsCount={totalAlertsCount}
        />

        {/* Trial Days Countdown Banner (If on 15-day free trial) */}
        {!isSuperAdmin && !isTrialExpired && currentSubscription?.provider === 'free_trial' && (
          <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white px-4 py-2 text-xs flex items-center justify-between border-b border-blue-800/40 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold">Prueba Gratuita (15 días):</span>
              <span className="text-blue-200">
                Te quedan <strong>{daysRemainingInTrial} {daysRemainingInTrial === 1 ? 'día' : 'días'}</strong> de acceso completo.
              </span>
            </div>
            <Link
              to="/plans"
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1 transition-colors shrink-0 shadow-2xs"
            >
              <Zap className="w-3.5 h-3.5 text-amber-300" />
              <span>Activar Plan</span>
            </Link>
          </div>
        )}

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-8">
          {isTrialExpired && location.pathname !== '/plans' && location.pathname !== '/settings' ? (
            <TrialExpiredNotice />
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Mobile & Tablet Quick Bottom Navigation Bar */}
      <nav 
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
        aria-label="Navegación móvil"
      >
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-xs font-medium transition-colors ${
              isActive
                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Inicio</span>
        </NavLink>

        <NavLink
          to="/projects"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-xs font-medium transition-colors ${
              isActive
                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <FolderKanban className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Proyectos</span>
        </NavLink>

        <NavLink
          to="/monthly-expenses"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-xs font-medium transition-colors ${
              isActive
                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <CalendarClock className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Gastos</span>
        </NavLink>

        <NavLink
          to="/balance"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-xs font-medium transition-colors ${
              isActive
                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <Scale className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Balance</span>
        </NavLink>

        <button
          onClick={() => setIsMobileOpen(true)}
          className="flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          aria-label="Abrir menú completo"
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-tight">Menú</span>
        </button>
      </nav>

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        projects={projects}
        clients={clients}
        invoices={invoices}
        payments={payments}
      />

      {/* Alerts Drawer */}
      <AlertsDrawer
        isOpen={isAlertsOpen}
        onClose={() => setIsAlertsOpen(false)}
        projects={projects}
        invoices={invoices}
        products={products}
      />
    </div>
  );
};
