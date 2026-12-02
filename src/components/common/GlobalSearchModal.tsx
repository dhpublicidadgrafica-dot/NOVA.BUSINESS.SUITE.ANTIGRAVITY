import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderKanban, Users, Receipt, CreditCard, Boxes, ArrowRight, X } from 'lucide-react';
import { Project, Client, Invoice, Payment, InventoryItem } from '@/src/types';
import { formatMoney } from '@/src/utils/formatters';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  clients: Client[];
  invoices: Invoice[];
  payments: Payment[];
  inventoryItems?: InventoryItem[];
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  projects,
  clients,
  invoices,
  payments,
  inventoryItems = []
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const searchResults = useMemo(() => {
    if (!searchTerm.trim()) return { projects: [], clients: [], invoices: [], payments: [] };
    const term = searchTerm.toLowerCase();

    return {
      projects: projects.filter(p => 
        p.name.toLowerCase().includes(term) ||
        (p.clientName && p.clientName.toLowerCase().includes(term)) ||
        (p.responsible && p.responsible.toLowerCase().includes(term))
      ).slice(0, 4),

      clients: clients.filter(c => 
        c.name.toLowerCase().includes(term) ||
        (c.identification && c.identification.toLowerCase().includes(term)) ||
        (c.email && c.email.toLowerCase().includes(term)) ||
        (c.city && c.city.toLowerCase().includes(term))
      ).slice(0, 4),

      invoices: invoices.filter(i => 
        i.invoiceNumber.toLowerCase().includes(term) ||
        (i.clientName && i.clientName.toLowerCase().includes(term)) ||
        (i.projectName && i.projectName.toLowerCase().includes(term))
      ).slice(0, 4),

      payments: payments.filter(p => 
        (p.reference && p.reference.toLowerCase().includes(term)) ||
        (p.projectName && p.projectName.toLowerCase().includes(term)) ||
        (p.invoiceNumber && p.invoiceNumber.toLowerCase().includes(term))
      ).slice(0, 3),

      inventory: inventoryItems.filter(item =>
        item.name.toLowerCase().includes(term) ||
        item.sku.toLowerCase().includes(term) ||
        (item.category && item.category.toLowerCase().includes(term)) ||
        (item.location && item.location.toLowerCase().includes(term)) ||
        (item.supplier && item.supplier.toLowerCase().includes(term)) ||
        (item.description && item.description.toLowerCase().includes(term))
      ).slice(0, 4)
    };
  }, [searchTerm, projects, clients, invoices, payments, inventoryItems]);

  if (!isOpen) return null;

  const totalResults = 
    searchResults.projects.length + 
    searchResults.clients.length + 
    searchResults.invoices.length + 
    searchResults.payments.length +
    searchResults.inventory.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-100">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar proyectos, clientes, facturas, abonos..."
            className="flex-1 bg-transparent border-0 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-hidden"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800 rounded">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto p-3 space-y-4">
          {!searchTerm.trim() ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Escribe el nombre de un proyecto, empresa, número de factura o NIT para buscar al instante.
            </div>
          ) : totalResults === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No se encontraron resultados para &ldquo;<span className="font-semibold text-slate-700 dark:text-slate-200">{searchTerm}</span>&rdquo;
            </div>
          ) : (
            <>
              {/* Projects */}
              {searchResults.projects.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5 text-blue-500" />
                    Proyectos ({searchResults.projects.length})
                  </div>
                  <div className="mt-1 space-y-1">
                    {searchResults.projects.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          navigate(`/projects/${p.id}`);
                          onClose();
                        }}
                        className="w-full text-left flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {p.clientName} · {p.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {formatMoney(p.invoiceValue)}
                          </span>
                          <ArrowRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Clients */}
              {searchResults.clients.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-500" />
                    Clientes ({searchResults.clients.length})
                  </div>
                  <div className="mt-1 space-y-1">
                    {searchResults.clients.map(c => (
                      <button
                        key={c.id}
                        onClick={() => {
                          navigate(`/clients/${c.id}`);
                          onClose();
                        }}
                        className="w-full text-left flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {c.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            NIT: {c.identification || 'N/A'} · {c.city || 'Colombia'}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Invoices */}
              {searchResults.invoices.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-amber-500" />
                    Facturación ({searchResults.invoices.length})
                  </div>
                  <div className="mt-1 space-y-1">
                    {searchResults.invoices.map(i => (
                      <button
                        key={i.id}
                        onClick={() => {
                          navigate('/invoices');
                          onClose();
                        }}
                        className="w-full text-left flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {i.invoiceNumber} - {i.clientName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {i.projectName} · Estado: {i.status}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                          {formatMoney(i.value)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Payments */}
              {searchResults.payments.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-teal-500" />
                    Pagos y Abonos ({searchResults.payments.length})
                  </div>
                  <div className="mt-1 space-y-1">
                    {searchResults.payments.map(pay => (
                      <button
                        key={pay.id}
                        onClick={() => {
                          navigate('/payments');
                          onClose();
                        }}
                        className="w-full text-left flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {pay.reference || 'Abono'} - {pay.projectName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            Método: {pay.method}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          +{formatMoney(pay.amount)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
