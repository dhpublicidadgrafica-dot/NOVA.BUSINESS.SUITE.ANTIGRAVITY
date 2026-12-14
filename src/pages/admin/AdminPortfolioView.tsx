import React, { useEffect, useState, useMemo } from 'react';
import {
  Clock,
  Search,
  RefreshCw,
  Download,
  AlertTriangle,
  MessageCircle,
  DollarSign,
  CalendarPlus,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  Receipt,
  Building2,
  Phone,
  X
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { Company, PlanId } from '@/src/types';
import {
  fetchAllCompanies,
  updateCompanyStatusAndPlan,
  extendCompanyTrial,
  SUPERADMIN_OFFICIAL_COMPANY_ID
} from '@/src/services/saasService';
import {
  NovaPlatformInvoice,
  PlatformBillingCadence,
  PlatformPaymentMethod,
  PAYMENT_METHOD_LABELS,
  fetchPlatformInvoices,
  createPlatformPayment,
  getPlanPrice,
  getPlanDisplayName,
  buildWhatsAppUrl
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

type PortfolioCategory = 'OVERDUE' | 'EXPIRING_SOON' | 'PENDING_INVOICE' | 'SUSPENDED' | 'HEALTHY';
type PortfolioFilter = 'ATTENTION' | 'OVERDUE' | 'EXPIRING_SOON' | 'PENDING_INVOICE' | 'SUSPENDED' | 'ALL';

interface PortfolioRow {
  company: Company;
  daysLeft: number | null;
  pendingInvoices: NovaPlatformInvoice[];
  pendingInvoiceAmount: number;
  expectedAmountCOP: number;
  category: PortfolioCategory;
  reasonLabel: string;
}

export const AdminPortfolioView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant } = useTenant();
  const { addToast } = useToast();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [invoices, setInvoices] = useState<NovaPlatformInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<PortfolioFilter>('ATTENTION');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Modal de Pago Rápido desde Cartera
  const [payingRow, setPayingRow] = useState<PortfolioRow | null>(null);
  const [payPlanId, setPayPlanId] = useState<PlanId>('plan-business');
  const [payCadence, setPayCadence] = useState<PlatformBillingCadence>('monthly');
  const [payAmountCOP, setPayAmountCOP] = useState<number>(99900);
  const [payMethod, setPayMethod] = useState<PlatformPaymentMethod>('bancolombia');
  const [payReference, setPayReference] = useState('');
  const [payInvoiceId, setPayInvoiceId] = useState<string>('');
  const [payNotes, setPayNotes] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comps, invs, settingsSnap] = await Promise.all([
        fetchAllCompanies(),
        fetchPlatformInvoices(),
        getDocs(collection(db, 'settings')).catch(() => null)
      ]);

      const phoneMap = new Map<string, string>();
      if (settingsSnap && !settingsSnap.empty) {
        settingsSnap.docs.forEach((d) => {
          const data = d.data() as { companyId?: string; whatsapp?: string; phone?: string };
          const contact = (data.whatsapp || data.phone || '').trim();
          if (!contact) return;
          if (data.companyId) phoneMap.set(data.companyId, contact);
          if (d.id.startsWith('settings_')) phoneMap.set(d.id.replace('settings_', ''), contact);
        });
      }

      const clientCompanies = comps
        .filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID)
        .map((c) => ({
          ...c,
          phone: (c.phone || '').trim() || phoneMap.get(c.id) || ''
        }));

      setCompanies(clientCompanies);
      setInvoices(invs);
    } catch (e) {
      console.error(e);
      addToast('Error al cargar la cartera de suscripciones', 'error');
    } finally {
      setLoading(false);
    }
  };

  const portfolioRows = useMemo<PortfolioRow[]>(() => {
    const todayStr = new Date().toISOString().split('T')[0];

    return companies
      .map((company) => {
        const daysLeft = company.trialEndsAt
          ? Math.ceil((new Date(company.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          : null;

        const pendingInvoices = invoices.filter(
          (inv) => inv.companyId === company.id && (inv.status === 'pending' || inv.status === 'overdue')
        );
        const pendingInvoiceAmount = pendingInvoices.reduce((s, inv) => s + (Number(inv.totalCOP) || 0), 0);
        const hasOverdueInvoice = pendingInvoices.some(
          (inv) => inv.status === 'overdue' || (inv.dueDate && inv.dueDate < todayStr)
        );
        const planMonthlyPrice = getPlanPrice(company.planId, 'monthly');
        const expectedAmountCOP = pendingInvoiceAmount > 0 ? pendingInvoiceAmount : planMonthlyPrice;

        let category: PortfolioCategory = 'HEALTHY';
        let reasonLabel = 'Al día';

        if (company.status === 'suspended') {
          category = 'SUSPENDED';
          reasonLabel = 'Cuenta suspendida por cartera / administración';
        } else if (company.status === 'expired' || hasOverdueInvoice || (daysLeft !== null && daysLeft <= 0)) {
          category = 'OVERDUE';
          if (daysLeft !== null && daysLeft <= 0) {
            reasonLabel = `Vencida hace ${Math.abs(daysLeft)} día(s)`;
          } else {
            reasonLabel = 'Factura o suscripción en mora';
          }
        } else if (daysLeft !== null && daysLeft <= 5) {
          category = 'EXPIRING_SOON';
          reasonLabel = `Vence en ${daysLeft} día(s)`;
        } else if (pendingInvoiceAmount > 0) {
          category = 'PENDING_INVOICE';
          reasonLabel = `${pendingInvoices.length} factura(s) pendiente(s) de cobro`;
        } else {
          reasonLabel = daysLeft !== null ? `Vigente (${daysLeft} días restantes)` : 'Activa al día';
        }

        return {
          company,
          daysLeft,
          pendingInvoices,
          pendingInvoiceAmount,
          expectedAmountCOP,
          category,
          reasonLabel
        };
      })
      .sort((a, b) => {
        const priority: Record<PortfolioCategory, number> = {
          OVERDUE: 0,
          EXPIRING_SOON: 1,
          PENDING_INVOICE: 2,
          SUSPENDED: 3,
          HEALTHY: 4
        };
        if (priority[a.category] !== priority[b.category]) {
          return priority[a.category] - priority[b.category];
        }
        return (a.daysLeft ?? 999) - (b.daysLeft ?? 999);
      });
  }, [companies, invoices]);

  const stats = useMemo(() => {
    const overdue = portfolioRows.filter((r) => r.category === 'OVERDUE');
    const expiring = portfolioRows.filter((r) => r.category === 'EXPIRING_SOON');
    const suspended = portfolioRows.filter((r) => r.category === 'SUSPENDED');
    const attention = portfolioRows.filter((r) => r.category !== 'HEALTHY');
    const allPendingInvoices = invoices.filter((i) => i.status === 'pending' || i.status === 'overdue');

    const atRiskAmount = attention.reduce((s, r) => s + r.expectedAmountCOP, 0);
    const pendingInvoicesTotal = allPendingInvoices.reduce((s, i) => s + (Number(i.totalCOP) || 0), 0);

    return {
      atRiskAmount,
      overdueCount: overdue.length,
      expiringCount: expiring.length,
      suspendedCount: suspended.length,
      attentionCount: attention.length,
      pendingInvoicesCount: allPendingInvoices.length,
      pendingInvoicesTotal
    };
  }, [portfolioRows, invoices]);

  const filteredRows = useMemo(() => {
    return portfolioRows.filter((row) => {
      if (filter === 'ATTENTION' && row.category === 'HEALTHY') return false;
      if (filter !== 'ALL' && filter !== 'ATTENTION' && row.category !== filter) return false;

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.company.name.toLowerCase().includes(q) ||
        (row.company.email || '').toLowerCase().includes(q) ||
        (row.company.phone || '').toLowerCase().includes(q) ||
        getPlanDisplayName(row.company.planId).toLowerCase().includes(q)
      );
    });
  }, [portfolioRows, filter, searchTerm]);

  const buildCollectionMessage = (row: PortfolioRow): string => {
    const planName = getPlanDisplayName(row.company.planId);
    const amountFmt = `$${row.expectedAmountCOP.toLocaleString('es-CO')} COP`;

    if (row.category === 'SUSPENDED') {
      return `Hola ${row.company.name}, te saludamos desde NOVA BUSINESS SUITE. Tu cuenta se encuentra suspendida temporalmente. Para reactivar tu plan ${planName} (${amountFmt}) y recuperar el acceso inmediato, escríbenos por este medio y te enviamos los datos de pago.`;
    }
    if (row.category === 'OVERDUE') {
      return `Hola ${row.company.name}, te recordamos desde NOVA BUSINESS SUITE que tu suscripción ${planName} se encuentra vencida (${amountFmt}). Por favor realiza el pago para mantener tu acceso activo sin interrupciones. ¡Quedamos atentos!`;
    }
    if (row.category === 'EXPIRING_SOON') {
      return `Hola ${row.company.name}, te saludamos desde NOVA BUSINESS SUITE. Tu período actual del plan ${planName} vence en ${row.daysLeft} día(s). Renueva ahora por ${amountFmt} para seguir operando sin pausas.`;
    }
    if (row.pendingInvoices.length > 0) {
      const invNums = row.pendingInvoices.map((i) => i.invoiceNumber).join(', ');
      return `Hola ${row.company.name}, te compartimos un recordatorio amable sobre la cuenta de cobro ${invNums} de NOVA BUSINESS SUITE por valor de ${amountFmt}. Una vez realices la transferencia nos envías el comprobante por aquí.`;
    }
    return `Hola ${row.company.name}, te saludamos desde el equipo comercial de NOVA BUSINESS SUITE. ¿Cómo ha sido tu experiencia con el plan ${planName}?`;
  };

  const openQuickPaymentModal = (row: PortfolioRow) => {
    setPayingRow(row);
    setPayPlanId(row.company.planId);
    setPayCadence('monthly');
    setPayAmountCOP(row.expectedAmountCOP);
    setPayMethod('bancolombia');
    setPayReference('');
    setPayInvoiceId(row.pendingInvoices[0]?.id || '');
    setPayNotes(
      row.pendingInvoices[0]
        ? `Cobro cartera · Factura ${row.pendingInvoices[0].invoiceNumber}`
        : `Renovación plan ${getPlanDisplayName(row.company.planId)}`
    );
  };

  const handleConfirmQuickPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingRow) return;
    setIsSubmittingPay(true);
    try {
      const linkedInvoice = payingRow.pendingInvoices.find((i) => i.id === payInvoiceId);
      await createPlatformPayment({
        companyId: payingRow.company.id,
        companyName: payingRow.company.name,
        companyEmail: payingRow.company.email,
        planId: payPlanId,
        invoiceId: linkedInvoice?.id,
        invoiceNumber: linkedInvoice?.invoiceNumber,
        amountPaidCOP: Number(payAmountCOP) || 0,
        gatewayTransactionId: payReference.trim() || undefined,
        paymentMethod: payMethod,
        paymentStatus: 'approved',
        notes: payNotes,
        activateCompanyPlan: true,
        billingCadence: payCadence,
        actorEmail: user?.email || 'SuperAdmin'
      });

      addToast(`Pago registrado y suscripción activada para ${payingRow.company.name}`, 'success');
      setPayingRow(null);
      await loadData();
      await refreshTenant();
    } catch (err) {
      console.error(err);
      addToast('Error al registrar el pago en cartera', 'error');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleExtendGrace = async (company: Company, days: number) => {
    setProcessingId(company.id);
    try {
      await extendCompanyTrial(company.id, days, user?.email || 'SuperAdmin');
      addToast(`Prórroga de +${days} días otorgada a ${company.name}`, 'success');
      await loadData();
      await refreshTenant();
    } catch {
      addToast('No se pudo aplicar la prórroga', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleSuspend = async (company: Company) => {
    setProcessingId(company.id);
    try {
      const nextStatus = company.status === 'suspended' ? 'active' : 'suspended';
      await updateCompanyStatusAndPlan(company.id, nextStatus, company.planId, user?.email || 'SuperAdmin');
      addToast(
        nextStatus === 'suspended'
          ? `Acceso suspendido para ${company.name}`
          : `Acceso reactivado para ${company.name}`,
        nextStatus === 'suspended' ? 'warning' : 'success'
      );
      await loadData();
      await refreshTenant();
    } catch {
      addToast('Error al cambiar estado de la empresa', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleExportCSV = () => {
    if (filteredRows.length === 0) {
      addToast('No hay registros de cartera para exportar', 'warning');
      return;
    }
    const headers = [
      'Empresa',
      'Email',
      'Celular',
      'Plan',
      'Estado Cuenta',
      'Categoría Cartera',
      'Detalle',
      'Días Restantes',
      'Facturas Pendientes',
      'Monto Esperado (COP)'
    ];
    const rows = filteredRows.map((r) => [
      r.company.name,
      r.company.email || '',
      r.company.phone || '',
      getPlanDisplayName(r.company.planId),
      r.company.status,
      r.category,
      r.reasonLabel,
      r.daysLeft ?? 'N/A',
      r.pendingInvoices.length,
      r.expectedAmountCOP
    ]);
    exportToCSV(`nova-cartera-${new Date().toISOString().split('T')[0]}`, headers, rows);
    addToast('Reporte de cartera exportado en CSV', 'success');
  };

  const getCategoryBadge = (cat: PortfolioCategory) => {
    switch (cat) {
      case 'OVERDUE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <AlertTriangle className="w-3 h-3" /> En Mora / Vencida
          </span>
        );
      case 'EXPIRING_SOON':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="w-3 h-3" /> Por Vencer
          </span>
        );
      case 'PENDING_INVOICE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
            <Receipt className="w-3 h-3" /> Factura Pendiente
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-300 border border-slate-500/30">
            <PauseCircle className="w-3 h-3" /> Suspendida
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Al Día
          </span>
        );
    }
  };

  if (loading) {
    return <LoadingState message="Calculando antigüedad de cartera y vencimientos SaaS..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1">
            <Clock className="w-3.5 h-3.5" /> Gestión de Cartera y Cobranza SaaS
          </span>
          <h1 className="text-2xl font-bold text-white tracking-tight">Cartera de Suscripciones</h1>
          <p className="text-sm text-[#8F9BB3] mt-0.5">
            Control de vencimientos, cuentas en mora, recordatorios de pago por WhatsApp y reactivación inmediata.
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
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A1D43] border border-amber-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Cartera por Gestionar</p>
          <p className="text-2xl font-extrabold text-white mt-2">
            ${stats.atRiskAmount.toLocaleString('es-CO')}
          </p>
          <p className="text-xs text-[#8F9BB3] mt-1">{stats.attentionCount} empresa(s) requieren seguimiento</p>
        </div>

        <div className="bg-[#0A1D43] border border-rose-500/25 rounded-2xl p-5">
          <p className="text-xs font-semibold text-rose-400 uppercase tracking-wider">En Mora / Vencidas</p>
          <p className="text-2xl font-extrabold text-white mt-2">{stats.overdueCount}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Con período vencido o factura atrasada</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#1CD3FF] uppercase tracking-wider">Por Vencer (≤ 5 días)</p>
          <p className="text-2xl font-extrabold text-white mt-2">{stats.expiringCount}</p>
          <p className="text-xs text-[#8F9BB3] mt-1">Ideal para envío preventivo de cobro</p>
        </div>

        <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[#8F50FF] uppercase tracking-wider">Facturas sin Cobrar</p>
          <p className="text-2xl font-extrabold text-white mt-2">
            ${stats.pendingInvoicesTotal.toLocaleString('es-CO')}
          </p>
          <p className="text-xs text-[#8F9BB3] mt-1">{stats.pendingInvoicesCount} cuenta(s) de cobro abiertas</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'ATTENTION', label: `Por Gestionar (${stats.attentionCount})` },
              { id: 'OVERDUE', label: `En Mora (${stats.overdueCount})` },
              { id: 'EXPIRING_SOON', label: `Por Vencer (${stats.expiringCount})` },
              { id: 'PENDING_INVOICE', label: 'Facturas Pendientes' },
              { id: 'SUSPENDED', label: `Suspendidas (${stats.suspendedCount})` },
              { id: 'ALL', label: `Todas (${portfolioRows.length})` }
            ] as { id: PortfolioFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filter === tab.id
                  ? 'bg-[#186FFF] text-white shadow-sm'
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
            placeholder="Buscar empresa, celular o plan..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-bold text-white">
              {filter === 'ATTENTION' ? '¡Cartera sana! No hay empresas en mora ni por vencer' : 'Sin resultados para este filtro'}
            </h3>
            <p className="text-xs text-[#8F9BB3] mt-1">
              Puedes cambiar al filtro "Todas" para revisar el estado de vigencia de todos los tenants registrados.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#07112B] border-b border-[#1E3460] text-[11px] uppercase tracking-wider text-[#8F9BB3]">
                  <th className="py-3.5 px-4 font-bold">Empresa / Contacto</th>
                  <th className="py-3.5 px-4 font-bold">Plan</th>
                  <th className="py-3.5 px-4 font-bold">Estado de Cartera</th>
                  <th className="py-3.5 px-4 font-bold">Vencimiento</th>
                  <th className="py-3.5 px-4 font-bold text-right">Saldo / Renovación</th>
                  <th className="py-3.5 px-4 font-bold text-right">Gestión de Cobro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3460]/70 text-sm">
                {filteredRows.map((row) => {
                  const waUrl = buildWhatsAppUrl(row.company.phone, buildCollectionMessage(row));
                  const busy = processingId === row.company.id;

                  return (
                    <tr key={row.company.id} className="hover:bg-[#102654]/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#186FFF]/15 border border-[#186FFF]/30 flex items-center justify-center text-[#1CD3FF] shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-white leading-tight">{row.company.name}</p>
                            <p className="text-xs text-[#8F9BB3] mt-0.5">{row.company.email || 'Sin correo'}</p>
                            {row.company.phone && (
                              <p className="text-[11px] text-[#1CD3FF] flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3" /> {row.company.phone}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex px-2.5 py-1 rounded-lg text-xs font-bold bg-[#07112B] border border-[#1E3460] text-white">
                          {getPlanDisplayName(row.company.planId)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {getCategoryBadge(row.category)}
                          <p className="text-[11px] text-[#8F9BB3]">{row.reasonLabel}</p>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-[#C5CEE0]">
                        {row.company.trialEndsAt
                          ? new Date(row.company.trialEndsAt).toLocaleDateString('es-CO', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })
                          : 'Sin fecha límite'}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <p className="font-extrabold text-white">
                          ${row.expectedAmountCOP.toLocaleString('es-CO')}
                        </p>
                        <p className="text-[11px] text-[#8F9BB3]">
                          {row.pendingInvoices.length > 0
                            ? `${row.pendingInvoices.length} factura(s) abierta(s)`
                            : 'Valor mensual plan'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Enviar recordatorio de pago por WhatsApp"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition-all"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Cobrar
                            </a>
                          ) : (
                            <span
                              title="La empresa no tiene celular registrado"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-500/10 text-slate-500 border border-slate-700 text-xs font-semibold cursor-not-allowed"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Sin Tel.
                            </span>
                          )}

                          <button
                            onClick={() => openQuickPaymentModal(row)}
                            disabled={busy}
                            title="Registrar pago recibido y activar/renovar plan"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#186FFF] hover:bg-[#155AD4] text-white text-xs font-bold transition-all disabled:opacity-50"
                          >
                            <DollarSign className="w-3.5 h-3.5" /> Pagar
                          </button>

                          <button
                            onClick={() => handleExtendGrace(row.company, 7)}
                            disabled={busy}
                            title="Dar prórroga de gracia (+7 días)"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#07112B] hover:bg-[#102654] text-[#1CD3FF] border border-[#1E3460] text-xs font-bold transition-all disabled:opacity-50"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" /> +7d
                          </button>

                          <button
                            onClick={() => handleToggleSuspend(row.company)}
                            disabled={busy}
                            title={row.company.status === 'suspended' ? 'Reactivar empresa' : 'Suspender por mora'}
                            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-bold transition-all disabled:opacity-50 ${
                              row.company.status === 'suspended'
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                                : 'bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25'
                            }`}
                          >
                            {row.company.status === 'suspended' ? (
                              <PlayCircle className="w-3.5 h-3.5" />
                            ) : (
                              <PauseCircle className="w-3.5 h-3.5" />
                            )}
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

      {/* Modal de Pago Rápido desde Cartera */}
      {payingRow && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0A1D43] border border-[#1E3460] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#07112B] border-b border-[#1E3460] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Registrar Cobro de Cartera</h2>
                <p className="text-xs text-[#8F9BB3]">{payingRow.company.name}</p>
              </div>
              <button
                onClick={() => setPayingRow(null)}
                className="p-1.5 rounded-lg text-[#8F9BB3] hover:text-white hover:bg-[#102654]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmQuickPayment} className="p-6 space-y-4">
              {payingRow.pendingInvoices.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">
                    Vincular Factura Pendiente (Opcional)
                  </label>
                  <select
                    value={payInvoiceId}
                    onChange={(e) => {
                      const invId = e.target.value;
                      setPayInvoiceId(invId);
                      const inv = payingRow.pendingInvoices.find((i) => i.id === invId);
                      if (inv) {
                        setPayAmountCOP(inv.totalCOP);
                        setPayPlanId(inv.planId);
                        setPayCadence(inv.billingCadence);
                        setPayNotes(`Cobro cartera · Factura ${inv.invoiceNumber}`);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="">-- Sin vincular factura --</option>
                    {payingRow.pendingInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} · ${inv.totalCOP.toLocaleString('es-CO')} COP (Vence {inv.dueDate})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Plan a Activar</label>
                  <select
                    value={payPlanId}
                    onChange={(e) => {
                      const nextPlan = e.target.value as PlanId;
                      setPayPlanId(nextPlan);
                      if (!payInvoiceId) setPayAmountCOP(getPlanPrice(nextPlan, payCadence));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="plan-essential">NOVA Essential</option>
                    <option value="plan-business">NOVA Business</option>
                    <option value="plan-enterprise">NOVA Enterprise</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Ciclo de Vigencia</label>
                  <select
                    value={payCadence}
                    onChange={(e) => {
                      const nextCadence = e.target.value as PlatformBillingCadence;
                      setPayCadence(nextCadence);
                      if (!payInvoiceId) setPayAmountCOP(getPlanPrice(payPlanId, nextCadence));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    <option value="monthly">Mensual (+30 días)</option>
                    <option value="yearly">Anual (+365 días)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Valor Recibido (COP)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={payAmountCOP}
                    onChange={(e) => setPayAmountCOP(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white font-bold focus:outline-none focus:border-[#186FFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Método de Pago</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PlatformPaymentMethod)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                  >
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PlatformPaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">
                  Comprobante / Referencia de Transacción
                </label>
                <input
                  type="text"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  placeholder="Ej. Comprobante Bancolombia #994821"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white placeholder-[#8F9BB3] focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#C5CEE0] mb-1.5">Observaciones</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07112B] border border-[#1E3460] text-sm text-white focus:outline-none focus:border-[#186FFF]"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
                Al confirmar, el pago quedará registrado como <strong>Aprobado</strong>, se marcará como pagada la factura vinculada (si aplica) y la empresa pasará inmediatamente a estado <strong>Activa</strong>.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingRow(null)}
                  className="px-4 py-2 rounded-xl bg-[#07112B] border border-[#1E3460] text-xs font-bold text-[#C5CEE0] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPay}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg disabled:opacity-50"
                >
                  {isSubmittingPay ? 'Procesando...' : 'Confirmar Pago y Activar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
