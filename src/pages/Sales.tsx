import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShoppingBag, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Calendar, 
  DollarSign, 
  CreditCard, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  FileText, 
  Trash2, 
  ChevronRight,
  TrendingUp,
  Package,
  Wrench,
  Eye,
  RefreshCw,
  Paperclip
} from 'lucide-react';
import { Project, Invoice, Client, Payment } from '@/src/types';
import { subscribeToProjects, deleteProject } from '@/src/services/projectsService';
import { subscribeToInvoices } from '@/src/services/invoicesService';
import { subscribeToClients } from '@/src/services/clientsService';
import { subscribeToPayments } from '@/src/services/paymentsService';
import { formatMoney } from '@/src/utils/formatters';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useToast } from '@/src/context/ToastContext';
import { useTenant } from '@/src/context/TenantContext';
import { SaleModal } from '@/src/components/sales/SaleModal';
import { SaleReceiptModal } from '@/src/components/sales/SaleReceiptModal';
import { PaymentModal } from '@/src/components/payments/PaymentModal';
import { AttachmentViewerModal } from '@/src/components/common/AttachmentViewerModal';

type SalesPeriodOption = 'THIS_MONTH' | 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_MONTH' | 'THIS_YEAR' | 'ALL' | 'CUSTOM';

export const Sales: React.FC = () => {
  const { addToast } = useToast();
  const { currentCompany } = useTenant();

  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  // Modals state
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<Project | null>(null);
  const [selectedSaleForPayment, setSelectedSaleForPayment] = useState<Project | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState<{
    url: string;
    name?: string;
    type?: string;
    size?: number;
    title?: string;
  } | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState<SalesPeriodOption>('THIS_MONTH');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('ALL');
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>('ALL');

  useEffect(() => {
    const companyId = currentCompany?.id;
    const unsubProjects = subscribeToProjects(setAllProjects, companyId);
    const unsubInvoices = subscribeToInvoices(setInvoices, companyId);
    const unsubClients = subscribeToClients(setClients, companyId);
    const unsubPayments = subscribeToPayments(setPayments, companyId);

    return () => {
      unsubProjects();
      unsubInvoices();
      unsubClients();
      unsubPayments();
    };
  }, [currentCompany?.id]);

  // Filter only sales (type === 'sale')
  const sales = useMemo(() => {
    return allProjects.filter(p => p.type === 'sale');
  }, [allProjects]);

  // Date range calculation
  const dateRange = useMemo(() => {
    const now = new Date();
    const start = new Date();
    const end = new Date();

    if (periodFilter === 'TODAY') {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'LAST_7_DAYS') {
      start.setDate(now.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'THIS_MONTH') {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'LAST_MONTH') {
      start.setMonth(now.getMonth() - 1, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth(), 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'LAST_30_DAYS') {
      start.setDate(now.getDate() - 30);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'THIS_YEAR') {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
    } else if (periodFilter === 'CUSTOM' && customStartDate && customEndDate) {
      const s = new Date(`${customStartDate}T00:00:00`);
      const e = new Date(`${customEndDate}T23:59:59`);
      return { start: s, end: e };
    } else {
      return null;
    }
    return { start, end };
  }, [periodFilter, customStartDate, customEndDate]);

  // Apply date filters
  const dateFilteredSales = useMemo(() => {
    if (!dateRange) return sales;
    return sales.filter(s => {
      if (!s.date) return false;
      const d = new Date(s.date.includes('T') ? s.date : `${s.date}T12:00:00`);
      return d >= dateRange.start && d <= dateRange.end;
    });
  }, [sales, dateRange]);

  // Apply search, payment status, and client filters
  const filteredSales = useMemo(() => {
    return dateFilteredSales.filter(sale => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = sale.name?.toLowerCase().includes(q);
        const matchClient = sale.clientName?.toLowerCase().includes(q);
        const matchItem = sale.items?.some(it => {
          const itemName = it.name || it.productName || '';
          return itemName.toLowerCase().includes(q) || (it.sku && it.sku.toLowerCase().includes(q));
        });
        if (!matchName && !matchClient && !matchItem) return false;
      }

      // Client filter
      if (selectedClientFilter !== 'ALL' && sale.clientId !== selectedClientFilter) {
        return false;
      }

      // Payment status filter
      if (paymentStatusFilter !== 'ALL') {
        const bal = sale.balance ?? 0;
        const paid = sale.totalPaid ?? 0;
        if (paymentStatusFilter === 'PAID' && bal > 0) return false;
        if (paymentStatusFilter === 'PARTIAL' && (paid <= 0 || bal <= 0)) return false;
        if (paymentStatusFilter === 'PENDING' && paid > 0) return false;
      }

      return true;
    });
  }, [dateFilteredSales, searchQuery, selectedClientFilter, paymentStatusFilter]);

  // Financial KPIs
  const totalSalesAmount = useMemo(() => {
    return dateFilteredSales.reduce((sum, s) => sum + (s.invoiceValue || 0), 0);
  }, [dateFilteredSales]);

  const totalCollectedAmount = useMemo(() => {
    return dateFilteredSales.reduce((sum, s) => sum + (s.totalPaid || 0), 0);
  }, [dateFilteredSales]);

  const totalPendingBalance = useMemo(() => {
    return dateFilteredSales.reduce((sum, s) => sum + Math.max(0, s.balance || 0), 0);
  }, [dateFilteredSales]);

  const averageTicket = useMemo(() => {
    if (dateFilteredSales.length === 0) return 0;
    return Math.round(totalSalesAmount / dateFilteredSales.length);
  }, [dateFilteredSales, totalSalesAmount]);

  // Delete sale handler
  const handleDeleteSale = async (sale: Project) => {
    if (window.confirm(`¿Estás seguro de eliminar la venta "${sale.name}"? Esta acción no se puede deshacer.`)) {
      try {
        await deleteProject(sale.id);
        addToast('Venta eliminada correctamente', 'info');
      } catch (err: any) {
        console.error(err);
        addToast('Error al eliminar la venta', 'error');
      }
    }
  };

  // Export CSV handler
  const handleExportCsv = () => {
    if (filteredSales.length === 0) {
      addToast('No hay ventas para exportar con los filtros seleccionados', 'warning');
      return;
    }
    const headers = [
      'Fecha',
      'Concepto',
      'Cliente',
      'Total Venta',
      'Total Cobrado',
      'Saldo Pendiente',
      'Estado Pago',
      'Responsable',
      'Cantidad Ítems',
      'Observaciones'
    ];
    const rows = filteredSales.map(s => [
      s.date,
      s.name,
      s.clientName || 'Cliente Ocasional',
      s.invoiceValue,
      s.totalPaid || 0,
      s.balance || 0,
      (s.balance || 0) <= 0 ? 'PAGADA' : (s.totalPaid || 0) > 0 ? 'ABONO PARCIAL' : 'PENDIENTE',
      s.responsible || 'N/A',
      s.items?.length || 1,
      s.observations || ''
    ]);
    exportToCSV(`Ventas_${new Date().toISOString().split('T')[0]}`, headers, rows);
    addToast('Archivo CSV de ventas descargado con éxito', 'success');
  };

  // Open Payment modal for specific sale
  const handleOpenPayment = (sale: Project) => {
    setSelectedSaleForPayment(sale);
    setIsPaymentModalOpen(true);
  };

  // Matched invoice for receipt
  const matchedInvoiceForReceipt = useMemo(() => {
    if (!selectedSaleForReceipt) return null;
    return invoices.find(inv => inv.projectId === selectedSaleForReceipt.id) || null;
  }, [selectedSaleForReceipt, invoices]);

  const matchedClientForReceipt = useMemo(() => {
    if (!selectedSaleForReceipt) return null;
    return clients.find(c => c.id === selectedSaleForReceipt.clientId) || null;
  }, [selectedSaleForReceipt, clients]);

  return (
    <div className="space-y-6">
      
      {/* Header View */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Módulo de Ventas
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              {sales.length} {sales.length === 1 ? 'venta' : 'ventas'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Registro de ventas comerciales directas, salida de mercancía, servicios y comprobantes
          </p>
        </div>

        {/* Primary Action Button - styled identically to Nuevo Proyecto */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 rounded-lg shadow-2xs transition-all cursor-pointer"
            title="Exportar listado a Excel / CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSaleModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-98 rounded-lg shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nueva Venta</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Ventas */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Total Ventas
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {formatMoney(totalSalesAmount)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {dateFilteredSales.length} transacciones registradas
          </p>
        </div>

        {/* Total Cobrado */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Total Cobrado
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {formatMoney(totalCollectedAmount)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Efectivo, transferencias y abonos
          </p>
        </div>

        {/* Saldo Pendiente (Créditos) */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Por Cobrar (Crédito)
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black font-mono ${totalPendingBalance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>
            {formatMoney(totalPendingBalance)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Saldos pendientes de pago
          </p>
        </div>

        {/* Ticket Promedio */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">
              Ticket Promedio
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {formatMoney(averageTicket)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Valor medio por operación de venta
          </p>
        </div>

      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          
          {/* Search box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar por cliente, concepto o producto..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Quick period buttons & dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={periodFilter}
              onChange={e => setPeriodFilter(e.target.value as SalesPeriodOption)}
              className="text-xs py-1.5 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-hidden focus:border-blue-500"
            >
              <option value="THIS_MONTH">Este Mes</option>
              <option value="TODAY">Hoy</option>
              <option value="LAST_7_DAYS">Últimos 7 días</option>
              <option value="LAST_30_DAYS">Últimos 30 días</option>
              <option value="LAST_MONTH">Mes Anterior</option>
              <option value="THIS_YEAR">Este Año</option>
              <option value="ALL">Todo el Historial</option>
              <option value="CUSTOM">Personalizado...</option>
            </select>

            <select
              value={paymentStatusFilter}
              onChange={e => setPaymentStatusFilter(e.target.value)}
              className="text-xs py-1.5 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-hidden focus:border-blue-500"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="PAID">Contado (Pagadas 100%)</option>
              <option value="PARTIAL">Abono Parcial</option>
              <option value="PENDING">Pendientes (A Crédito)</option>
            </select>

            <select
              value={selectedClientFilter}
              onChange={e => setSelectedClientFilter(e.target.value)}
              className="text-xs py-1.5 px-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-hidden focus:border-blue-500 max-w-[180px] truncate"
            >
              <option value="ALL">Todos los Clientes</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom date range if CUSTOM is selected */}
        {periodFilter === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-500">Rango personalizado:</span>
            <input
              type="date"
              value={customStartDate}
              onChange={e => setCustomStartDate(e.target.value)}
              className="py-1 px-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
            />
            <span className="text-slate-400">hasta</span>
            <input
              type="date"
              value={customEndDate}
              onChange={e => setCustomEndDate(e.target.value)}
              className="py-1 px-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
            />
          </div>
        )}
      </div>

      {/* Sales Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No se encontraron ventas registradas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              {sales.length === 0
                ? 'Comienza registrando la primera venta de productos o servicios con el botón superior.'
                : 'No hay ventas que coincidan con los filtros o término de búsqueda seleccionado.'}
            </p>
            {sales.length === 0 && (
              <button
                type="button"
                onClick={() => setIsSaleModalOpen(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                Registrar Primera Venta
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase">
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Concepto / Venta</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Ítems</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Cobrado</th>
                  <th className="py-3 px-4 text-right">Saldo</th>
                  <th className="py-3 px-4 text-center">Estado Pago</th>
                  <th className="py-3 px-4 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSales.map(sale => {
                  const bal = sale.balance ?? 0;
                  const paid = sale.totalPaid ?? 0;
                  const isPaid = bal <= 0;
                  const isPartial = paid > 0 && bal > 0;
                  const itemsCount = sale.items?.length || 1;
                  const hasProducts = sale.items?.some(i => i.itemType === 'PRODUCTO');
                  const hasServices = sale.items?.some(i => i.itemType === 'SERVICIO');
                  
                  const matchedInv = invoices.find(i => i.projectId === sale.id);
                  const attachmentUrl = sale.attachmentUrl || matchedInv?.attachmentUrl;
                  const attachmentName = sale.attachmentName || matchedInv?.attachmentName;
                  const attachmentType = sale.attachmentType || matchedInv?.attachmentType;
                  const attachmentSize = sale.attachmentSize || matchedInv?.attachmentSize;

                  return (
                    <tr 
                      key={sale.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Fecha */}
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 font-mono">
                        {sale.date}
                      </td>

                      {/* Concepto / Nombre */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                            {sale.name}
                          </span>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            {hasProducts && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                <Package className="w-2.5 h-2.5" /> Productos
                              </span>
                            )}
                            {hasServices && (
                              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                                <Wrench className="w-2.5 h-2.5" /> Servicios
                              </span>
                            )}
                            {attachmentUrl && (
                              <button
                                type="button"
                                onClick={() => setViewingAttachment({
                                  url: attachmentUrl,
                                  name: attachmentName || 'Comprobante.jpg',
                                  type: attachmentType || 'image/jpeg',
                                  size: attachmentSize,
                                  title: `Comprobante / Factura - ${sale.name}`
                                })}
                                className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                                title={`Ver soporte adjunto (${attachmentName || 'Comprobante'})`}
                              >
                                <Paperclip className="w-2.5 h-2.5" />
                                <span>{attachmentType === 'application/pdf' ? 'PDF Adjunto' : 'IMG Adjunta'}</span>
                              </button>
                            )}
                            {sale.responsible && (
                              <span className="text-[10px] text-slate-400">
                                · Por: {sale.responsible}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                          {sale.clientName || 'Cliente Ocasional'}
                        </span>
                      </td>

                      {/* Ítems breakdown */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 font-medium">
                          {itemsCount} {itemsCount === 1 ? 'ítem' : 'ítems'}
                        </span>
                      </td>

                      {/* Total */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        {formatMoney(sale.invoiceValue)}
                      </td>

                      {/* Cobrado */}
                      <td className="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                        {formatMoney(paid)}
                      </td>

                      {/* Saldo */}
                      <td className="py-3 px-4 text-right font-mono">
                        {bal > 0 ? (
                          <span className="text-rose-600 font-bold">
                            {formatMoney(bal)}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">$0</span>
                        )}
                      </td>

                      {/* Estado de Pago */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> Contado
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            <Clock className="w-3 h-3" /> Abono Parcial
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                            <Clock className="w-3 h-3" /> A Crédito
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          {/* Ver Comprobante */}
                          <button
                            type="button"
                            onClick={() => setSelectedSaleForReceipt(sale)}
                            className="p-1.5 rounded-lg text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                            title="Ver e Imprimir Comprobante de Venta"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Ver soporte adjunto si existe */}
                          {attachmentUrl && (
                            <button
                              type="button"
                              onClick={() => setViewingAttachment({
                                url: attachmentUrl,
                                name: attachmentName || 'Comprobante.jpg',
                                type: attachmentType || 'image/jpeg',
                                size: attachmentSize,
                                title: `Comprobante / Factura - ${sale.name}`
                              })}
                              className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              title={`Ver comprobante o factura adjunta (${attachmentName || 'Documento'})`}
                            >
                              <Paperclip className="w-4 h-4" />
                            </button>
                          )}

                          {/* Registrar Abono si tiene saldo */}
                          {bal > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenPayment(sale)}
                              className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              title="Registrar Abono o Pago"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}

                          {/* Eliminar Venta */}
                          <button
                            type="button"
                            onClick={() => handleDeleteSale(sale)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Eliminar registro de venta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sale Modal (+ Nueva Venta) */}
      <SaleModal
        isOpen={isSaleModalOpen}
        onClose={() => setIsSaleModalOpen(false)}
        onSaleSuccess={(res) => {
          // If sale registered, open its receipt directly
          const newSaleObj = allProjects.find(p => p.id === res?.projectId);
          if (newSaleObj) {
            setSelectedSaleForReceipt(newSaleObj);
          }
        }}
      />

      {/* Sale Receipt Modal */}
      <SaleReceiptModal
        isOpen={!!selectedSaleForReceipt}
        onClose={() => setSelectedSaleForReceipt(null)}
        sale={selectedSaleForReceipt}
        client={matchedClientForReceipt}
        invoice={matchedInvoiceForReceipt}
      />

      {/* Payment Modal for Abonos */}
      {isPaymentModalOpen && selectedSaleForPayment && (
        <PaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedSaleForPayment(null);
          }}
          projects={allProjects}
          invoices={invoices}
          initialProjectId={selectedSaleForPayment.id}
          initialInvoiceId={invoices.find(i => i.projectId === selectedSaleForPayment.id)?.id}
        />
      )}

      {/* Attachment Viewer Modal */}
      <AttachmentViewerModal
        isOpen={!!viewingAttachment}
        onClose={() => setViewingAttachment(null)}
        attachmentUrl={viewingAttachment?.url}
        attachmentName={viewingAttachment?.name}
        attachmentType={viewingAttachment?.type}
        attachmentSize={viewingAttachment?.size}
        title={viewingAttachment?.title || 'Comprobante / Factura Adjunta'}
      />

    </div>
  );
};
