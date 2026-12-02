import React from 'react';
import { X, AlertCircle, Clock, CheckCircle2, ChevronRight, Boxes } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Project, Invoice, InventoryProduct } from '@/src/types';
import { formatMoney, formatDate } from '@/src/utils/formatters';

interface AlertsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  invoices: Invoice[];
  products?: InventoryProduct[];
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({
  isOpen,
  onClose,
  projects,
  invoices,
  products = []
}) => {
  const navigate = useNavigate();
  if (!isOpen) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1. Overdue invoices
  const overdueInvoices = invoices.filter(inv => {
    if (inv.balance <= 0) return false;
    const due = new Date(inv.dueDate.includes('T') ? inv.dueDate : `${inv.dueDate}T23:59:59`);
    return due < today;
  });

  // 2. Invoices due this week (within 7 days)
  const nextWeek = new Date(today.getTime() + 7 * 86400000);
  const soonDueInvoices = invoices.filter(inv => {
    if (inv.balance <= 0) return false;
    const due = new Date(inv.dueDate.includes('T') ? inv.dueDate : `${inv.dueDate}T23:59:59`);
    return due >= today && due <= nextWeek;
  });

  // 3. Delayed projects (deliveryDate past and not finished/delivered/cancelled)
  const delayedProjects = projects.filter(p => {
    if (p.status === 'TERMINADO' || p.status === 'ENTREGADO' || p.status === 'CANCELADO') return false;
    if (!p.deliveryDate) return false;
    const d = new Date(p.deliveryDate.includes('T') ? p.deliveryDate : `${p.deliveryDate}T23:59:59`);
    return d < today;
  });

  // 4. Projects in review
  const reviewProjects = projects.filter(p => p.status === 'REVISIÓN');

  // 5. Projects in production for > 15 days
  const longProductionProjects = projects.filter(p => {
    if (p.status !== 'PRODUCCIÓN') return false;
    const created = new Date(p.createdAt);
    const diffDays = Math.floor((today.getTime() - created.getTime()) / 86400000);
    return diffDays >= 15;
  });

  // 6. Recently delivered projects
  const deliveredProjects = projects.filter(p => p.status === 'ENTREGADO').slice(0, 3);

  // 7. Low stock & Out of stock products
  const lowStockProducts = products.filter(p => p.status === 'ACTIVO' && p.currentStock <= p.minStock);

  const totalAlertsCount = overdueInvoices.length + soonDueInvoices.length + delayedProjects.length + lowStockProducts.length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-2xs animate-in fade-in duration-150">
      <div 
        className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800"
        onClick={e => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Centro de Alertas y Notificaciones
            </h2>
            {totalAlertsCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                {totalAlertsCount}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Alerts Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* LOW STOCK INVENTORY ALERT */}
          {lowStockProducts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <span className="flex items-center gap-1.5">
                  <Boxes className="w-4 h-4 text-amber-500" />
                  📦 Stock Bajo o Agotado ({lowStockProducts.length})
                </span>
                <button
                  onClick={() => { navigate('/inventory'); onClose(); }}
                  className="text-[11px] underline hover:text-amber-700"
                >
                  Ir a inventario
                </button>
              </div>
              <div className="space-y-1.5">
                {lowStockProducts.slice(0, 5).map(p => (
                  <div
                    key={p.id}
                    onClick={() => { navigate('/inventory'); onClose(); }}
                    className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 cursor-pointer hover:border-amber-300 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-amber-950 dark:text-amber-200 truncate max-w-xs">
                        {p.name}
                      </span>
                      <span className={`font-mono text-xs font-bold px-1.5 py-0.2 rounded ${
                        p.currentStock <= 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {p.currentStock} {p.unit}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-400">
                      SKU: {p.sku} · Nivel mínimo configurado: {p.minStock} {p.unit}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* OVERDUE INVOICES */}
          {overdueInvoices.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                  🔴 Facturas vencidas ({overdueInvoices.length})
                </span>
                <button
                  onClick={() => { navigate('/invoices'); onClose(); }}
                  className="text-[11px] underline hover:text-rose-700"
                >
                  Ver todas
                </button>
              </div>
              <div className="space-y-1.5">
                {overdueInvoices.map(inv => (
                  <div
                    key={inv.id}
                    onClick={() => { navigate('/invoices'); onClose(); }}
                    className="p-3 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 cursor-pointer hover:border-rose-300 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-rose-950 dark:text-rose-200">
                        {inv.invoiceNumber} · {inv.clientName}
                      </span>
                      <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-300">
                        {formatMoney(inv.balance)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-rose-700/80 dark:text-rose-400">
                      Venció el {formatDate(inv.dueDate)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* INVOICES DUE THIS WEEK */}
          {soonDueInvoices.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <span className="flex items-center gap-1.5">
                  🟡 Facturas por vencer esta semana ({soonDueInvoices.length})
                </span>
              </div>
              <div className="space-y-1.5">
                {soonDueInvoices.map(inv => (
                  <div
                    key={inv.id}
                    onClick={() => { navigate('/invoices'); onClose(); }}
                    className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 cursor-pointer hover:border-amber-300 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                        {inv.invoiceNumber} · {inv.clientName}
                      </span>
                      <span className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {formatMoney(inv.balance)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400">
                      Vence el {formatDate(inv.dueDate)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DELAYED PROJECTS */}
          {delayedProjects.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                🟠 Proyectos atrasados ({delayedProjects.length})
              </div>
              <div className="space-y-1.5">
                {delayedProjects.map(p => (
                  <div
                    key={p.id}
                    onClick={() => { navigate(`/projects/${p.id}`); onClose(); }}
                    className="p-3 rounded-lg bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/30 cursor-pointer hover:border-orange-300 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-bold text-orange-950 dark:text-orange-200 truncate">
                        {p.name}
                      </span>
                      <ChevronRight className="w-4 h-4 text-orange-400 shrink-0" />
                    </div>
                    <p className="mt-0.5 text-[11px] text-orange-800 dark:text-orange-300">
                      Fecha pactada: {formatDate(p.deliveryDate)} · Estado: {p.status}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LONG IN PRODUCTION */}
          {longProductionProjects.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                ⚙️ {longProductionProjects.length} proyectos llevan más de 15 días en producción
              </div>
              <div className="space-y-1.5">
                {longProductionProjects.map(p => (
                  <div
                    key={p.id}
                    onClick={() => { navigate(`/projects/${p.id}`); onClose(); }}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 cursor-pointer hover:border-blue-300 transition-colors text-xs"
                  >
                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{p.name}</p>
                    <p className="text-[11px] text-slate-500">Resp: {p.responsible || 'N/A'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROJECTS IN REVIEW */}
          {reviewProjects.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                🔵 Proyectos en revisión ({reviewProjects.length})
              </div>
              <div className="space-y-1.5">
                {reviewProjects.map(p => (
                  <div
                    key={p.id}
                    onClick={() => { navigate(`/projects/${p.id}`); onClose(); }}
                    className="p-2.5 rounded-lg bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200/50 dark:border-cyan-900/30 cursor-pointer hover:border-cyan-300 transition-colors text-xs"
                  >
                    <span className="font-semibold text-cyan-950 dark:text-cyan-200">{p.name}</span>
                    <p className="text-[11px] text-cyan-700 dark:text-cyan-400">{p.clientName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RECENTLY DELIVERED */}
          {deliveredProjects.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                🟢 Proyectos entregados recientes
              </div>
              <div className="space-y-1.5">
                {deliveredProjects.map(p => (
                  <div
                    key={p.id}
                    onClick={() => { navigate(`/projects/${p.id}`); onClose(); }}
                    className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/30 cursor-pointer hover:border-emerald-300 transition-colors text-xs"
                  >
                    <span className="font-semibold text-emerald-950 dark:text-emerald-200">{p.name}</span>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Entregado a {p.clientName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {totalAlertsCount === 0 && reviewProjects.length === 0 && (
            <div className="py-12 text-center text-slate-400">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">¡Todo al día!</p>
              <p className="text-xs text-slate-500 mt-1">No hay facturas vencidas ni proyectos atrasados.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
