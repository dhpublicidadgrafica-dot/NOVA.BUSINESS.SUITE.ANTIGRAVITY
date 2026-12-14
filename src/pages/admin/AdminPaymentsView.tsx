import React, { useEffect, useState, useMemo } from 'react';
import {
  DollarSign,
  Plus,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  Printer,
  Trash2,
  X,
  CreditCard
} from 'lucide-react';
import { Company, PlanId } from '@/src/types';
import { fetchAllCompanies, SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';
import {
  NovaPlatformPayment,
  PlatformBillingCadence,
  PlatformPaymentMethod,
  PlatformPaymentStatus,
  PAYMENT_METHOD_LABELS,
  fetchPlatformPayments,
  createPlatformPayment,
  updatePlatformPaymentStatus,
  deletePlatformPayment,
  getPlanPrice,
  getPlanDisplayName
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminPaymentsView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant } = useTenant();
  const { addToast } = useToast();

  const [payments, setPayments] = useState<NovaPlatformPayment[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // New Payment Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [planId, setPlanId] = useState<PlanId>('plan-business');
  const [cadence, setCadence] = useState<PlatformBillingCadence>('monthly');
  const [amountPaidCOP, setAmountPaidCOP] = useState<number>(99900);
  const [paymentMethod, setPaymentMethod] = useState<PlatformPaymentMethod>('bancolombia');
  const [paymentStatus, setPaymentStatus] = useState<PlatformPaymentStatus>('approved');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [activatePlan, setActivatePlan] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Printable receipt modal
  const [receiptPayment, setReceiptPayment] = useState<NovaPlatformPayment | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [list, comps] = await Promise.all([fetchPlatformPayments(), fetchAllCompanies()]);
      const clientComps = comps.filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID);
      setPayments(list);
      setCompanies(clientComps);
      if (clientComps.length > 0 && !companyId) {
        setCompanyId(clientComps[0].id);
      }
    } catch (e) {
      console.error(e);
      addToast('Error al cargar pagos recibidos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setAmountPaidCOP(getPlanPrice(planId, cadence));
  }, [planId, cadence]);

  const stats = useMemo(() => {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const approved = payments.filter((p) => p.paymentStatus === 'approved');
    const pending = payments.filter((p) => p.paymentStatus === 'pending');

    return {
      totalApproved: approved.reduce((s, p) => s + (Number(p.amountPaidCOP) || 0), 0),
      monthApproved: approved
        .filter((p) => (p.receivedAt || '').startsWith(monthPrefix))
        .reduce((s, p) => s + (Number(p.amountPaidCOP) || 0), 0),
      pendingAmount: pending.reduce((s, p) => s + (Number(p.amountPaidCOP) || 0), 0),
      pendingCount: pending.length,
      totalCount: payments.length
    };
  }, [payments]);

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'ALL' && p.paymentStatus !== statusFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        p.companyName.toLowerCase().includes(q) ||
        (p.gatewayTransactionId || '').toLowerCase().includes(q) ||
        (p.invoiceNumber || '').toLowerCase().includes(q) ||
        PAYMENT_METHOD_LABELS[p.paymentMethod].toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, searchTerm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const comp = companies.find((c) => c.id === companyId);
    if (!comp) {
      addToast('Selecciona una empresa cliente', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await createPlatformPayment({
        companyId: comp.id,
        companyName: comp.name,
        companyEmail: comp.email,
        planId,
        amountPaidCOP: Number(amountPaidCOP) || 0,
        paymentMethod,
        paymentStatus,
        gatewayTransactionId: reference,
        notes,
        activateCompanyPlan: activatePlan,
        billingCadence: cadence,
        actorEmail: user?.email || 'SuperAdmin'
      });

      addToast(`Pago de "${comp.name}" registrado por $${amountPaidCOP.toLocaleString('es-CO')} COP`, 'success');
      setIsModalOpen(false);
      setReference('');
      setNotes('');
      await loadData();
      await refreshTenant();
    } catch (err: any) {
      addToast('Error al registrar pago: ' + (err?.message || ''), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprovePending = async (p: NovaPlatformPayment) => {
    await updatePlatformPaymentStatus(p.id, 'approved', user?.email || 'SuperAdmin');
    addToast(`Pago de "${p.companyName}" aprobado y plan activado`, 'success');
    await loadData();
    await refreshTenant();
  };

  const handleDelete = async (p: NovaPlatformPayment) => {
    if (!window.confirm(`¿Eliminar el pago ${p.gatewayTransactionId || p.id}?`)) return;
    await deletePlatformPayment(p.id);
    addToast('Pago eliminado', 'info');
    await loadData();
  };

  const handleExport = () => {
    const headers = ['Fecha', 'Empresa', 'Referencia', 'Factura', 'Método', 'Estado', 'Monto COP', 'Notas'];
    const rows = filtered.map((p) => [
      new Date(p.receivedAt).toLocaleDateString('es-CO'),
      p.companyName,
      p.gatewayTransactionId || '',
      p.invoiceNumber || '',
      PAYMENT_METHOD_LABELS[p.paymentMethod],
      p.paymentStatus,
      p.amountPaidCOP,
      p.notes || ''
    ]);
    exportToCSV('pagos-plataforma-nova.csv', headers, rows);
    addToast('Reporte CSV de pagos descargado', 'success');
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando pagos recibidos de suscripciones..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Recaudos de Plataforma</span>
            <span aria-hidden="true">·</span>
            <span>{payments.length} transacciones</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Pagos Recibidos por Suscripciones</h1>
          <p className="text-xs text-slate-400 mt-1">
            Registra y concilia pagos por Bancolombia, Nequi, PSE o Wompi, y emite comprobantes oficiales de NOVA.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Exportar CSV</span>
          </button>
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Pago</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-emerald-500/30">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Total Recaudado</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400 font-mono">
            ${stats.totalApproved.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Recaudo Este Mes</span>
            <CheckCircle2 className="w-4 h-4 text-[#1CD3FF]" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">
            ${stats.monthApproved.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-amber-500/30">
          <div className="flex items-center justify-between text-xs text-amber-300 mb-1">
            <span>Pendientes por Verificar ({stats.pendingCount})</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-amber-300 font-mono">
            ${stats.pendingAmount.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Total Recibos</span>
            <CreditCard className="w-4 h-4 text-[#8F50FF]" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">{stats.totalCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Buscar por empresa, referencia bancaria, factura o método..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0A1D43]/60 border border-slate-800 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#186FFF]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'ALL', label: 'Todos' },
            { id: 'approved', label: 'Aprobados' },
            { id: 'pending', label: 'Pendientes' },
            { id: 'declined', label: 'Rechazados' }
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(s.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === s.id
                  ? 'bg-[#186FFF] text-white'
                  : 'bg-[#0A1D43]/60 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Payments Table */}
      <div className="rounded-3xl bg-[#0A1D43]/50 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#07112B] border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Fecha</th>
                <th className="py-3.5 px-4">Empresa</th>
                <th className="py-3.5 px-4">Método / Referencia</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4 text-right">Monto (COP)</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hay pagos registrados todavía.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#186FFF]/5 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(p.receivedAt).toLocaleDateString('es-CO')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white">{p.companyName}</div>
                      {p.planId && (
                        <div className="text-[10px] text-[#1CD3FF]">{getPlanDisplayName(p.planId)}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-200 font-medium">{PAYMENT_METHOD_LABELS[p.paymentMethod]}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Ref: {p.gatewayTransactionId || 'N/A'} {p.invoiceNumber ? `· ${p.invoiceNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          p.paymentStatus === 'approved'
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/50'
                            : p.paymentStatus === 'pending'
                            ? 'bg-amber-950/80 text-amber-300 border border-amber-800/50'
                            : 'bg-rose-950/80 text-rose-300 border border-rose-800/50'
                        }`}
                      >
                        {p.paymentStatus === 'approved'
                          ? 'Aprobado'
                          : p.paymentStatus === 'pending'
                          ? 'Pendiente'
                          : 'Rechazado'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-emerald-400">
                      ${p.amountPaidCOP.toLocaleString('es-CO')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.paymentStatus === 'pending' && (
                          <button
                            onClick={() => handleApprovePending(p)}
                            className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Aprobar
                          </button>
                        )}
                        <button
                          onClick={() => setReceiptPayment(p)}
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[#1CD3FF] hover:bg-slate-800 cursor-pointer"
                          title="Ver e imprimir recibo de pago"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 cursor-pointer"
                          title="Eliminar pago"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Nuevo Pago */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-[#07112B] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">Registrar Pago Recibido</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Empresa Cliente *</label>
                <select
                  required
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  <option value="">-- Seleccionar --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Plan</label>
                  <select
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value as PlanId)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                  >
                    <option value="plan-essential">Essential</option>
                    <option value="plan-business">Business</option>
                    <option value="plan-enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Ciclo</label>
                  <select
                    value={cadence}
                    onChange={(e) => setCadence(e.target.value as PlatformBillingCadence)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                  >
                    <option value="monthly">Mensual</option>
                    <option value="yearly">Anual</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-emerald-300 mb-1">Monto Recibido (COP) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={amountPaidCOP}
                    onChange={(e) => setAmountPaidCOP(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-emerald-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Estado</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PlatformPaymentStatus)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                  >
                    <option value="approved">Aprobado</option>
                    <option value="pending">Pendiente</option>
                    <option value="declined">Rechazado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Método de Pago</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PlatformPaymentMethod)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Referencia / N° Comprobante</label>
                <input
                  type="text"
                  placeholder="Ej. Nequi #458912"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Notas</label>
                <input
                  type="text"
                  placeholder="Detalle del recaudo..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer text-slate-200">
                <input type="checkbox" checked={activatePlan} onChange={(e) => setActivatePlan(e.target.checked)} />
                <span>Activar / extender suscripción de la empresa automáticamente</span>
              </label>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Guardando...' : 'Guardar Pago'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Recibo Oficial Imprimible */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white text-slate-900 rounded-3xl p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="NOVA" className="w-10 h-10 object-contain" />
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">NOVA BUSINESS SUITE</h3>
                  <p className="text-[11px] text-slate-500">Comprobante Oficial de Recaudo SaaS</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold uppercase">
                  {receiptPayment.paymentStatus === 'approved' ? 'PAGO APROBADO' : receiptPayment.paymentStatus.toUpperCase()}
                </span>
                <p className="text-[11px] font-mono text-slate-500 mt-1">
                  {receiptPayment.gatewayTransactionId || receiptPayment.id}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 uppercase text-[10px] font-bold block">Empresa Cliente</span>
                <strong className="text-slate-900">{receiptPayment.companyName}</strong>
                <p className="text-slate-500">{receiptPayment.companyEmail}</p>
              </div>
              <div className="text-right">
                <span className="text-slate-400 uppercase text-[10px] font-bold block">Fecha de Pago</span>
                <strong className="text-slate-900 font-mono">
                  {new Date(receiptPayment.receivedAt).toLocaleDateString('es-CO')}
                </strong>
                <p className="text-slate-500">{PAYMENT_METHOD_LABELS[receiptPayment.paymentMethod]}</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Concepto</span>
                <span className="text-xs font-bold text-slate-900">
                  Suscripción {receiptPayment.planId ? getPlanDisplayName(receiptPayment.planId) : 'NOVA BUSINESS SUITE'}
                </span>
                {receiptPayment.notes && <p className="text-[11px] text-slate-500">{receiptPayment.notes}</p>}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Valor Recibido</span>
                <strong className="text-xl font-extrabold font-mono text-emerald-600">
                  ${receiptPayment.amountPaidCOP.toLocaleString('es-CO')} COP
                </strong>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-slate-100">
              NOVA BUSINESS SUITE · https://novasuite.com.co · comercial@novasuite.com.co
            </div>

            <div className="flex justify-end gap-2 print:hidden">
              <button
                onClick={() => setReceiptPayment(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir / PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
