import React, { useEffect, useState, useMemo } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  Ban,
  Trash2,
  X,
  FileText
} from 'lucide-react';
import { Company, PlanId } from '@/src/types';
import { fetchAllCompanies, SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';
import {
  NovaPlatformInvoice,
  NovaPlatformSettings,
  DEFAULT_PLATFORM_SETTINGS,
  PlatformBillingCadence,
  PlatformInvoiceStatus,
  PlatformPaymentMethod,
  PAYMENT_METHOD_LABELS,
  fetchPlatformInvoices,
  createPlatformInvoice,
  updatePlatformInvoiceStatus,
  deletePlatformInvoice,
  createPlatformPayment,
  fetchPlatformSettings,
  getPlanPrice,
  getPlanDisplayName
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminInvoicesView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant } = useTenant();
  const { addToast } = useToast();

  const [invoices, setInvoices] = useState<NovaPlatformInvoice[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [platformSettings, setPlatformSettings] = useState<NovaPlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Modal Emitir Factura
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [legalNameCustomer, setLegalNameCustomer] = useState('');
  const [taxIdCustomer, setTaxIdCustomer] = useState('');
  const [emailCustomer, setEmailCustomer] = useState('');
  const [planId, setPlanId] = useState<PlanId>('plan-business');
  const [cadence, setCadence] = useState<PlatformBillingCadence>('monthly');
  const [concept, setConcept] = useState('Suscripción SaaS NOVA Business (Mensual)');
  const [subtotalCOP, setSubtotalCOP] = useState<number>(99900);
  const [taxRatePercent, setTaxRatePercent] = useState<number>(0);
  const [issuedAt, setIssuedAt] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [initialStatus, setInitialStatus] = useState<'pending' | 'paid'>('pending');
  const [paymentMethod, setPaymentMethod] = useState<PlatformPaymentMethod>('bancolombia');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal Vista Previa / Impresión
  const [previewInvoice, setPreviewInvoice] = useState<NovaPlatformInvoice | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invs, comps, settings] = await Promise.all([
        fetchPlatformInvoices(),
        fetchAllCompanies(),
        fetchPlatformSettings()
      ]);
      const clientComps = comps.filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID);
      setInvoices(invs);
      setCompanies(clientComps);
      setPlatformSettings(settings);

      if (clientComps.length > 0 && !companyId) {
        const first = clientComps[0];
        setCompanyId(first.id);
        setLegalNameCustomer(first.name);
        setTaxIdCustomer(first.taxId || '');
        setEmailCustomer(first.email || '');
        setPlanId(first.planId);
        setSubtotalCOP(getPlanPrice(first.planId, 'monthly'));
        setConcept(`Suscripción SaaS ${getPlanDisplayName(first.planId)} (Mensual)`);
      }
    } catch (e) {
      console.error(e);
      addToast('Error al cargar facturación de licencias NOVA', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCompany = (id: string) => {
    setCompanyId(id);
    const comp = companies.find((c) => c.id === id);
    if (!comp) return;
    setLegalNameCustomer(comp.name);
    setTaxIdCustomer(comp.taxId || '');
    setEmailCustomer(comp.email || '');
    setPlanId(comp.planId);
    const price = getPlanPrice(comp.planId, cadence);
    setSubtotalCOP(price);
    setConcept(`Suscripción SaaS ${getPlanDisplayName(comp.planId)} (${cadence === 'yearly' ? 'Anual' : 'Mensual'})`);
  };

  const handlePlanOrCadenceChange = (nextPlan: PlanId, nextCadence: PlatformBillingCadence) => {
    setPlanId(nextPlan);
    setCadence(nextCadence);
    setSubtotalCOP(getPlanPrice(nextPlan, nextCadence));
    setConcept(`Suscripción SaaS ${getPlanDisplayName(nextPlan)} (${nextCadence === 'yearly' ? 'Anual' : 'Mensual'})`);
  };

  const effectiveStatus = (inv: NovaPlatformInvoice): PlatformInvoiceStatus => {
    if (inv.status === 'pending' && inv.dueDate) {
      const todayStr = new Date().toISOString().split('T')[0];
      if (inv.dueDate < todayStr) return 'overdue';
    }
    return inv.status;
  };

  const stats = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let pending = 0;
    let paidCount = 0;
    let pendingCount = 0;

    invoices.forEach((inv) => {
      const st = effectiveStatus(inv);
      const amt = Number(inv.totalCOP) || 0;
      if (st !== 'void') billed += amt;
      if (st === 'paid') {
        collected += amt;
        paidCount++;
      } else if (st === 'pending' || st === 'overdue') {
        pending += amt;
        pendingCount++;
      }
    });

    return { billed, collected, pending, paidCount, pendingCount, totalCount: invoices.length };
  }, [invoices]);

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      const st = effectiveStatus(inv);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.legalNameCustomer.toLowerCase().includes(q) ||
        (inv.taxIdCustomer || '').toLowerCase().includes(q) ||
        (inv.emailCustomer || '').toLowerCase().includes(q) ||
        inv.concept.toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, searchTerm]);

  const previewTaxIVA = Math.round((subtotalCOP * taxRatePercent) / 100);
  const previewTotal = subtotalCOP + previewTaxIVA;

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !legalNameCustomer.trim()) {
      addToast('Selecciona una empresa cliente válida', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createPlatformInvoice({
        companyId,
        legalNameCustomer: legalNameCustomer.trim(),
        taxIdCustomer: taxIdCustomer.trim(),
        emailCustomer: emailCustomer.trim(),
        planId,
        billingCadence: cadence,
        concept: concept.trim() || `Licencia ${getPlanDisplayName(planId)}`,
        subtotalCOP: Number(subtotalCOP) || 0,
        taxRatePercent,
        status: initialStatus,
        issuedAt,
        dueDate,
        paymentMethod: initialStatus === 'paid' ? paymentMethod : undefined,
        notes,
        actorEmail: user?.email || 'SuperAdmin'
      });

      // Si se emitió directamente como Pagada, registrar el pago y activar la empresa
      if (initialStatus === 'paid') {
        await createPlatformPayment({
          companyId,
          companyName: legalNameCustomer.trim(),
          companyEmail: emailCustomer.trim(),
          planId,
          invoiceId: created.id,
          invoiceNumber: created.invoiceNumber,
          amountPaidCOP: created.totalCOP,
          paymentMethod,
          paymentStatus: 'approved',
          notes: `Pago inmediato · Factura ${created.invoiceNumber}`,
          activateCompanyPlan: true,
          billingCadence: cadence,
          actorEmail: user?.email || 'SuperAdmin'
        });
        await refreshTenant();
      }

      addToast(`Factura ${created.invoiceNumber} emitida correctamente`, 'success');
      setIsModalOpen(false);
      setNotes('');
      await loadData();
      setPreviewInvoice(created);
    } catch (err) {
      console.error(err);
      addToast('Error al emitir la factura de licencia', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsPaid = async (inv: NovaPlatformInvoice) => {
    setProcessingId(inv.id);
    try {
      await createPlatformPayment({
        companyId: inv.companyId,
        companyName: inv.legalNameCustomer,
        companyEmail: inv.emailCustomer,
        planId: inv.planId,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        amountPaidCOP: inv.totalCOP,
        paymentMethod: inv.paymentMethod || 'bancolombia',
        paymentStatus: 'approved',
        notes: `Pago de factura ${inv.invoiceNumber}`,
        activateCompanyPlan: true,
        billingCadence: inv.billingCadence,
        actorEmail: user?.email || 'SuperAdmin'
      });
      addToast(`Factura ${inv.invoiceNumber} marcada como PAGADA y suscripción activada`, 'success');
      await loadData();
      await refreshTenant();
    } catch {
      addToast('Error al registrar el pago de la factura', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleVoidInvoice = async (inv: NovaPlatformInvoice) => {
    if (!window.confirm(`¿Deseas anular la factura ${inv.invoiceNumber}?`)) return;
    setProcessingId(inv.id);
    try {
      await updatePlatformInvoiceStatus(inv.id, 'void');
      addToast(`Factura ${inv.invoiceNumber} anulada`, 'warning');
      await loadData();
    } catch {
      addToast('Error al anular la factura', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteInvoice = async (inv: NovaPlatformInvoice) => {
    if (!window.confirm(`¿Eliminar permanentemente la factura ${inv.invoiceNumber}?`)) return;
    setProcessingId(inv.id);
    try {
      await deletePlatformInvoice(inv.id);
      addToast(`Factura ${inv.invoiceNumber} eliminada`, 'info');
      await loadData();
    } catch {
      addToast('Error al eliminar la factura', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      addToast('No hay facturas para exportar', 'warning');
      return;
    }
    const headers = [
      'Número',
      'Fecha Emisión',
      'Fecha Vencimiento',
      'Cliente',
      'NIT',
      'Correo',
      'Plan',
      'Ciclo',
      'Concepto',
      'Subtotal (COP)',
      'IVA (COP)',
      'Total (COP)',
      'Estado'
    ];
    const rows = filtered.map((inv) => [
      inv.invoiceNumber,
      inv.issuedAt,
      inv.dueDate,
      inv.legalNameCustomer,
      inv.taxIdCustomer || '',
      inv.emailCustomer || '',
      inv.planName,
      inv.billingCadence === 'yearly' ? 'Anual' : 'Mensual',
      inv.concept,
      inv.subtotalCOP,
      inv.taxIVACOP,
      inv.totalCOP,
      effectiveStatus(inv)
    ]);
    exportToCSV(`nova-facturas-licencias-${new Date().toISOString().split('T')[0]}`, headers, rows);
    addToast('Facturas exportadas en CSV', 'success');
  };

  const getStatusBadge = (st: PlatformInvoiceStatus) => {
    switch (st) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Pagada
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <AlertTriangle className="w-3 h-3" /> Vencida
          </span>
        );
      case 'void':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-400 border border-slate-600/40">
            <Ban className="w-3 h-3" /> Anulada
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="w-3 h-3" /> Pendiente
          </span>
        );
    }
  };

  if (loading) {
    return <LoadingState message="Cargando facturación central de licencias NOVA..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1CD3FF] mb-1">
            <Receipt className="w-3.5 h-3.5" /> Facturación Central SaaS
          </span>
          <h1 className="text-2xl font-bold text-white tracking-tight">Facturación de Licencias NOVA</h1>
          <p className="text-sm text-[#8F9BB3] mt-0.5">
            Emite facturas y cuentas de cobro oficiales por suscripciones SaaS, controla recaudos e imprime PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1D43] border border-[#1E3460] text-[#C5CEE0] hover:text-white text-xs font-semibold transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Actualizar
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1D43] border border-[#1E3460] text-[#1CD3FF] hover:bg-[#102654] text-xs font-semibold transition-all"
          >
            <Download className="w-3.5 h-3.5" /> Exportar CSV
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold shadow-lg shadow-[#186FFF]/25 transition-all"
          >
            <Plus className="w-4 h-4" /> Emitir Factura
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#1CD3FF] uppercase tracking-wider">Total Facturado</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.billed.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Acumulado vigente (sin anuladas)</p>
        </div>

        <div className="bg-[#0A1D43] border border-emerald-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Recaudado (Pagadas)</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.collected.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">{stats.paidCount} factura(s) cobradas</p>
        </div>

        <div className="bg-[#0A1D43] border border-amber-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Saldo por Cobrar</p>
          <p className="text-2xl font-extrabold text-white mt-2">${stats.pending.toLocaleString('es-CO')}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">{stats.pendingCount} factura(s) pendientes o vencidas</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#8F50FF] uppercase tracking-wider">Documentos Emitidos</p>
          <p className="text-2xl font-extrabold text-white mt-2">{stats.totalCount}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Histórico total de plataforma</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL', label: 'Todas' },
            { id: 'paid', label: 'Pagadas' },
            { id: 'pending', label: 'Pendientes' },
            { id: 'overdue', label: 'Vencidas' },
            { id: 'void', label: 'Anuladas' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                statusFilter === tab.id
                  ? 'bg-[#186FFF] text-white'
                  : 'bg-[#07112B] text-[#8F9BB3] hover:text-white border border-[#1E3460]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#8F9BB3] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar # factura, empresa o NIT..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 text-[#8F9BB3] mx-auto mb-3 opacity-60" />
            <h3 className="text-base font-bold text-white">No hay facturas emitidas aún</h3>
            <p className="text-xs text-[#8F9BB3] mt-1 mb-4">
              Emite tu primera factura o cuenta de cobro oficial para las empresas suscritas a NOVA.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Emitir Primera Factura
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#07112B] border-b border-[#1E3460] text-[11px] uppercase tracking-wider text-[#8F9BB3]">
                  <th className="py-3.5 px-4 font-bold">Factura / Fecha</th>
                  <th className="py-3.5 px-4 font-bold">Empresa Cliente</th>
                  <th className="py-3.5 px-4 font-bold">Plan / Concepto</th>
                  <th className="py-3.5 px-4 font-bold">Estado</th>
                  <th className="py-3.5 px-4 font-bold text-right">Total (COP)</th>
                  <th className="py-3.5 px-4 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3460]/70 text-sm">
                {filtered.map((inv) => {
                  const st = effectiveStatus(inv);
                  const busy = processingId === inv.id;

                  return (
                    <tr key={inv.id} className="hover:bg-[#102654]/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-bold text-[#1CD3FF]">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-[#8F9BB3]">
                          Emitida: {inv.issuedAt} · Vence: {inv.dueDate}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-white">{inv.legalNameCustomer}</p>
                        <p className="text-xs text-[#8F9BB3]">
                          {inv.taxIdCustomer ? `NIT: ${inv.taxIdCustomer} · ` : ''}
                          {inv.emailCustomer || 'Sin correo'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="text-xs font-bold text-white">{inv.planName}</p>
                        <p className="text-[11px] text-[#8F9BB3] line-clamp-1">{inv.concept}</p>
                      </td>

                      <td className="py-3.5 px-4">{getStatusBadge(st)}</td>

                      <td className="py-3.5 px-4 text-right">
                        <p className="font-extrabold text-white">${inv.totalCOP.toLocaleString('es-CO')}</p>
                        {inv.taxIVACOP > 0 && (
                          <p className="text-[10px] text-[#8F9BB3]">
                            Incluye IVA {inv.taxRatePercent}% (${inv.taxIVACOP.toLocaleString('es-CO')})
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {(st === 'pending' || st === 'overdue') && (
                            <button
                              onClick={() => handleMarkAsPaid(inv)}
                              disabled={busy}
                              title="Marcar pagada, registrar ingreso y activar plan"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Pagar
                            </button>
                          )}

                          <button
                            onClick={() => setPreviewInvoice(inv)}
                            title="Ver e imprimir factura PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#07112B] hover:bg-[#102654] text-[#1CD3FF] border border-[#1E3460] text-xs font-bold transition-all"
                          >
                            <Printer className="w-3.5 h-3.5" /> PDF
                          </button>

                          {st !== 'void' && st !== 'paid' && (
                            <button
                              onClick={() => handleVoidInvoice(inv)}
                              disabled={busy}
                              title="Anular factura"
                              className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => handleDeleteInvoice(inv)}
                            disabled={busy}
                            title="Eliminar factura"
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Modal Emitir Factura */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-[#07112B] border-b border-[#1E3460] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Emitir Factura / Cuenta de Cobro NOVA</h2>
                <p className="text-xs text-[#8F9BB3]">Genera el documento de cobro oficial por uso de licencia SaaS.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#8F9BB3] hover:text-white hover:bg-[#102654]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Empresa Suscriptora *</label>
                  <select
                    required
                    value={companyId}
                    onChange={(e) => handleSelectCompany(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="">-- Seleccionar empresa --</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Razón Social en Factura *</label>
                  <input
                    type="text"
                    required
                    value={legalNameCustomer}
                    onChange={(e) => setLegalNameCustomer(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">NIT / Documento</label>
                  <input
                    type="text"
                    value={taxIdCustomer}
                    onChange={(e) => setTaxIdCustomer(e.target.value)}
                    placeholder="Ej. 901.234.567-8"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Correo de Facturación</label>
                  <input
                    type="email"
                    value={emailCustomer}
                    onChange={(e) => setEmailCustomer(e.target.value)}
                    placeholder="cliente@empresa.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Plan SaaS</label>
                  <select
                    value={planId}
                    onChange={(e) => handlePlanOrCadenceChange(e.target.value as PlanId, cadence)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="plan-essential">NOVA Essential</option>
                    <option value="plan-business">NOVA Business</option>
                    <option value="plan-enterprise">NOVA Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Ciclo</label>
                  <select
                    value={cadence}
                    onChange={(e) => handlePlanOrCadenceChange(planId, e.target.value as PlatformBillingCadence)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="monthly">Mensual</option>
                    <option value="yearly">Anual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">IVA (%)</label>
                  <select
                    value={taxRatePercent}
                    onChange={(e) => setTaxRatePercent(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value={0}>0% (Sin IVA / Cuenta de cobro)</option>
                    <option value={19}>19% (IVA Colombia)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Concepto / Descripción *</label>
                <input
                  type="text"
                  required
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Subtotal (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={subtotalCOP}
                    onChange={(e) => setSubtotalCOP(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white font-bold focus:outline-none focus:border-[#186FFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Fecha Emisión</label>
                  <input
                    type="date"
                    value={issuedAt}
                    onChange={(e) => setIssuedAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Fecha Vencimiento</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Estado Inicial</label>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as 'pending' | 'paid')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="pending">Pendiente de Pago (Cuenta de Cobro)</option>
                    <option value="paid">Pagada (Registra Pago y Activa Plan)</option>
                  </select>
                </div>

                {initialStatus === 'paid' && (
                  <div>
                    <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Método de Pago</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PlatformPaymentMethod)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                    >
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PlatformPaymentMethod[]).map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Notas / Instrucciones de Pago</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opcional: datos de cuenta o condiciones comerciales"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              {/* Resumen de Totales */}
              <div className="p-4 rounded-xl bg-[#07112B] border border-[#1E3460] flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-[#8F9BB3] space-y-0.5">
                  <p>Subtotal: <strong className="text-white">${subtotalCOP.toLocaleString('es-CO')} COP</strong></p>
                  <p>IVA ({taxRatePercent}%): <strong className="text-white">${previewTaxIVA.toLocaleString('es-CO')} COP</strong></p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-[#1CD3FF] font-bold">Total a Facturar</p>
                  <p className="text-2xl font-extrabold text-white">${previewTotal.toLocaleString('es-CO')} COP</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs font-bold text-[#C5CEE0] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold shadow-lg disabled:opacity-50"
                >
                  {isSubmitting ? 'Emitiendo...' : 'Emitir Factura'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Vista Previa / Impresión Oficial PDF */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="bg-white text-slate-900 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8 print:shadow-none print:rounded-none print:my-0">
            {/* Top actions (hidden on print) */}
            <div className="px-6 py-3 bg-[#07112B] text-white flex items-center justify-between print:hidden">
              <span className="text-xs font-bold tracking-wider uppercase text-[#1CD3FF]">
                Documento Oficial · {previewInvoice.invoiceNumber}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimir / Guardar PDF
                </button>
                <button
                  onClick={() => setPreviewInvoice(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Sheet */}
            <div className="p-8 space-y-6">
              {/* Emisor & Número */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
                <div className="flex items-start gap-3">
                  <img
                    src="/logo.png"
                    alt="NOVA BUSINESS SUITE"
                    className="w-12 h-12 rounded-xl object-contain bg-slate-950 p-1.5"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                      {platformSettings.platformName}
                    </h2>
                    <p className="text-xs font-semibold text-slate-600">{platformSettings.platformLegalName}</p>
                    <p className="text-xs text-slate-500">NIT: {platformSettings.platformTaxId}</p>
                    <p className="text-xs text-slate-500">{platformSettings.platformAddress}</p>
                    <p className="text-xs text-slate-500">{platformSettings.platformSupportEmail}</p>
                  </div>
                </div>

                <div className="sm:text-right">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    {previewInvoice.taxRatePercent > 0 ? 'Factura de Venta SaaS' : 'Cuenta de Cobro SaaS'}
                  </span>
                  <p className="text-xl font-mono font-extrabold text-slate-900 mt-0.5">
                    {previewInvoice.invoiceNumber}
                  </p>
                  <div className="mt-2 inline-block">
                    {effectiveStatus(previewInvoice) === 'paid' && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300">
                        PAGADA
                      </span>
                    )}
                    {effectiveStatus(previewInvoice) === 'pending' && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700 border border-amber-300">
                        PENDIENTE DE PAGO
                      </span>
                    )}
                    {effectiveStatus(previewInvoice) === 'overdue' && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                        VENCIDA
                      </span>
                    )}
                    {effectiveStatus(previewInvoice) === 'void' && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 text-slate-600">
                        ANULADA
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Datos Cliente y Fechas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Facturado a</p>
                  <p className="text-sm font-bold text-slate-900">{previewInvoice.legalNameCustomer}</p>
                  {previewInvoice.taxIdCustomer && (
                    <p className="text-slate-600">NIT / Doc: {previewInvoice.taxIdCustomer}</p>
                  )}
                  {previewInvoice.emailCustomer && (
                    <p className="text-slate-600">{previewInvoice.emailCustomer}</p>
                  )}
                </div>

                <div className="sm:text-right space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fechas y Condiciones</p>
                  <p className="text-slate-700">
                    Fecha emisión: <strong>{previewInvoice.issuedAt}</strong>
                  </p>
                  <p className="text-slate-700">
                    Fecha vencimiento: <strong>{previewInvoice.dueDate}</strong>
                  </p>
                  {previewInvoice.paymentMethod && (
                    <p className="text-slate-700">
                      Medio de pago: <strong>{PAYMENT_METHOD_LABELS[previewInvoice.paymentMethod]}</strong>
                    </p>
                  )}
                </div>
              </div>

              {/* Detalle */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4 font-bold">Descripción del Servicio</th>
                      <th className="py-2.5 px-4 font-bold text-center">Ciclo</th>
                      <th className="py-2.5 px-4 font-bold text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-slate-200">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">{previewInvoice.planName}</p>
                        <p className="text-slate-600 mt-0.5">{previewInvoice.concept}</p>
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        {previewInvoice.billingCadence === 'yearly' ? 'Anual' : 'Mensual'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        ${previewInvoice.subtotalCOP.toLocaleString('es-CO')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Totales */}
              <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-end">
                <div className="text-xs text-slate-600 max-w-sm space-y-1">
                  <p className="font-bold text-slate-800">Datos para pago / transferencia:</p>
                  <p>{platformSettings.platformBankInfo}</p>
                  {previewInvoice.notes && (
                    <p className="text-slate-500 pt-1">
                      <strong>Nota:</strong> {previewInvoice.notes}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold">${previewInvoice.subtotalCOP.toLocaleString('es-CO')}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>IVA ({previewInvoice.taxRatePercent}%)</span>
                    <span className="font-semibold">${previewInvoice.taxIVACOP.toLocaleString('es-CO')}</span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-slate-900 border-t border-slate-200 pt-2">
                    <span>TOTAL COP</span>
                    <span>${previewInvoice.totalCOP.toLocaleString('es-CO')}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 text-center text-[11px] text-slate-400">
                Documento generado por {platformSettings.platformName} · Soporte: {platformSettings.platformSupportWhatsapp}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
