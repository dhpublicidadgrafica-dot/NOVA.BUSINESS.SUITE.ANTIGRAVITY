import React, { useEffect, useState, useMemo } from 'react';
import {
  ShoppingBag,
  Plus,
  Search,
  Download,
  RefreshCw,
  TrendingUp,
  DollarSign,
  Award,
  Trash2,
  X,
  CheckCircle2
} from 'lucide-react';
import { Company, PlanId } from '@/src/types';
import { fetchAllCompanies, SUPERADMIN_OFFICIAL_COMPANY_ID } from '@/src/services/saasService';
import {
  NovaPlatformSale,
  PlatformBillingCadence,
  PlatformPaymentMethod,
  PlatformSaleType,
  PlatformSalesChannel,
  PAYMENT_METHOD_LABELS,
  SALE_TYPE_LABELS,
  fetchPlatformSales,
  createPlatformSale,
  deletePlatformSale,
  getPlanPrice
} from '@/src/services/novaPlatformService';
import { exportToCSV } from '@/src/utils/exportUtils';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { useToast } from '@/src/context/ToastContext';
import { LoadingState } from '@/src/components/common/LoadingState';

export const AdminSalesView: React.FC = () => {
  const { user } = useAuth();
  const { refreshTenant } = useTenant();
  const { addToast } = useToast();

  const [sales, setSales] = useState<NovaPlatformSale[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  // New Sale Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [planId, setPlanId] = useState<PlanId>('plan-business');
  const [cadence, setCadence] = useState<PlatformBillingCadence>('monthly');
  const [saleType, setSaleType] = useState<PlatformSaleType>('new_subscription');
  const [salesChannel, setSalesChannel] = useState<PlatformSalesChannel>('whatsapp_sales');
  const [paymentMethod, setPaymentMethod] = useState<PlatformPaymentMethod>('bancolombia');
  const [amountCOP, setAmountCOP] = useState<number>(99900);
  const [discountCOP, setDiscountCOP] = useState<number>(0);
  const [promoCode, setPromoCode] = useState('');
  const [gatewayRef, setGatewayRef] = useState('');
  const [notes, setNotes] = useState('');
  const [activateSub, setActivateSub] = useState(true);
  const [recordPayment, setRecordPayment] = useState(true);
  const [generateInvoice, setGenerateInvoice] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [salesList, comps] = await Promise.all([fetchPlatformSales(), fetchAllCompanies()]);
      const clientComps = comps.filter((c) => c.id !== SUPERADMIN_OFFICIAL_COMPANY_ID);
      setSales(salesList);
      setCompanies(clientComps);
      if (clientComps.length > 0 && !selectedCompanyId) {
        setSelectedCompanyId(clientComps[0].id);
      }
    } catch (e) {
      console.error(e);
      addToast('Error al cargar ventas de la plataforma', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const base = getPlanPrice(planId, cadence);
    setAmountCOP(Math.max(0, base - (Number(discountCOP) || 0)));
  }, [planId, cadence, discountCOP]);

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const totalRevenue = sales.reduce((sum, s) => sum + (Number(s.amountCOP) || 0), 0);
    const monthRevenue = sales
      .filter((s) => (s.createdAt || '').startsWith(currentMonthPrefix))
      .reduce((sum, s) => sum + (Number(s.amountCOP) || 0), 0);

    // MRR estimado basado en empresas activas pagas
    const activeCompanies = companies.filter((c) => c.status === 'active');
    const estimatedMRR = activeCompanies.reduce((sum, c) => sum + getPlanPrice(c.planId, 'monthly'), 0);
    const avgTicket = sales.length > 0 ? Math.round(totalRevenue / sales.length) : 0;

    return {
      totalRevenue,
      monthRevenue,
      estimatedMRR,
      avgTicket,
      count: sales.length
    };
  }, [sales, companies]);

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (typeFilter !== 'ALL' && s.saleType !== typeFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        s.companyName.toLowerCase().includes(q) ||
        s.planName.toLowerCase().includes(q) ||
        (s.promoCodeApplied || '').toLowerCase().includes(q) ||
        (s.notes || '').toLowerCase().includes(q)
      );
    });
  }, [sales, typeFilter, searchTerm]);

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const company = companies.find((c) => c.id === selectedCompanyId);
    if (!company) {
      addToast('Selecciona una empresa cliente', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await createPlatformSale({
        companyId: company.id,
        companyName: company.name,
        companyEmail: company.email,
        companyTaxId: company.taxId,
        planId,
        amountCOP: Number(amountCOP) || 0,
        discountCOP: Number(discountCOP) || 0,
        billingCadence: cadence,
        saleType,
        salesChannel,
        paymentMethod,
        promoCodeApplied: promoCode,
        gatewayTransactionId: gatewayRef,
        notes,
        activateSubscription: activateSub,
        recordPaymentImmediately: recordPayment,
        generateInvoice,
        actorEmail: user?.email || 'SuperAdmin'
      });

      addToast(`Venta registrada para "${company.name}" por $${amountCOP.toLocaleString('es-CO')} COP`, 'success');
      setIsModalOpen(false);
      setPromoCode('');
      setGatewayRef('');
      setNotes('');
      setDiscountCOP(0);
      await loadData();
      await refreshTenant();
    } catch (err: any) {
      addToast('Error al registrar venta: ' + (err?.message || ''), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (sale: NovaPlatformSale) => {
    if (!window.confirm(`¿Eliminar el registro de venta de "${sale.companyName}"?`)) return;
    await deletePlatformSale(sale.id);
    addToast('Registro de venta eliminado', 'info');
    await loadData();
  };

  const handleExport = () => {
    const headers = ['Fecha', 'Empresa', 'Plan', 'Tipo', 'Ciclo', 'Descuento COP', 'Total COP', 'Método', 'Cupón', 'Notas'];
    const rows = filteredSales.map((s) => [
      new Date(s.createdAt).toLocaleDateString('es-CO'),
      s.companyName,
      s.planName,
      SALE_TYPE_LABELS[s.saleType],
      s.billingCadence === 'yearly' ? 'Anual' : 'Mensual',
      s.discountCOP || 0,
      s.amountCOP,
      s.paymentMethod ? PAYMENT_METHOD_LABELS[s.paymentMethod] : 'N/A',
      s.promoCodeApplied || '',
      s.notes || ''
    ]);
    exportToCSV('ventas-plataforma-nova.csv', headers, rows);
    addToast('Reporte CSV de ventas descargado', 'success');
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando ventas comerciales de la plataforma..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#1CD3FF] uppercase tracking-wider mb-1">
            <span>Ingresos SaaS de la Suite</span>
            <span aria-hidden="true">·</span>
            <span>{sales.length} ventas registradas</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Ventas de la Plataforma NOVA</h1>
          <p className="text-xs text-slate-400 mt-1">
            Registro de licencias vendidas, renovaciones y upgrades de suscripción (aislado de las operaciones de los clientes).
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
            title="Recargar"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#186FFF] to-[#8F50FF] hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-[#186FFF]/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Venta</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-emerald-500/30">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Ventas Acumuladas</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400 font-mono">
            ${stats.totalRevenue.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Ventas Este Mes</span>
            <ShoppingBag className="w-4 h-4 text-[#1CD3FF]" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">
            ${stats.monthRevenue.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-blue-500/30">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>MRR Estimado (Activas)</span>
            <TrendingUp className="w-4 h-4 text-[#186FFF]" />
          </div>
          <p className="text-2xl font-extrabold text-[#1CD3FF] font-mono">
            ${stats.estimatedMRR.toLocaleString('es-CO')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A1D43]/70 border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Ticket Promedio</span>
            <Award className="w-4 h-4 text-[#8F50FF]" />
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">
            ${stats.avgTicket.toLocaleString('es-CO')}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Buscar venta por empresa, plan, cupón o notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0A1D43]/60 border border-slate-800 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#186FFF]"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'ALL', label: 'Todas' },
            { id: 'new_subscription', label: 'Nuevas' },
            { id: 'renewal', label: 'Renovaciones' },
            { id: 'upgrade', label: 'Upgrades' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTypeFilter(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                typeFilter === t.id
                  ? 'bg-[#186FFF] text-white'
                  : 'bg-[#0A1D43]/60 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sales Table */}
      <div className="rounded-3xl bg-[#0A1D43]/50 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#07112B] border-b border-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Fecha</th>
                <th className="py-3.5 px-4">Empresa Cliente</th>
                <th className="py-3.5 px-4">Plan & Ciclo</th>
                <th className="py-3.5 px-4">Tipo de Venta</th>
                <th className="py-3.5 px-4">Método</th>
                <th className="py-3.5 px-4 text-right">Valor Venta (COP)</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Aún no hay ventas de suscripciones registradas. Haz clic en <strong>"Registrar Venta"</strong> para crear la primera.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-[#186FFF]/5 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(s.createdAt).toLocaleDateString('es-CO')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white">{s.companyName}</div>
                      {s.notes && <div className="text-[11px] text-slate-400 truncate max-w-xs">{s.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-blue-950/70 text-[#1CD3FF] border border-blue-800/50 text-[10px] font-bold">
                        {s.planName}
                      </span>
                      <span className="ml-1.5 text-[10px] text-slate-400 uppercase">
                        {s.billingCadence === 'yearly' ? 'Anual' : 'Mensual'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-purple-950/70 text-purple-300 border border-purple-800/50 text-[10px] font-bold">
                        {SALE_TYPE_LABELS[s.saleType]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">
                      {s.paymentMethod ? PAYMENT_METHOD_LABELS[s.paymentMethod] : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-emerald-400">
                      ${s.amountCOP.toLocaleString('es-CO')}
                      {s.discountCOP ? (
                        <span className="block text-[10px] text-amber-400 font-normal">
                          Desc: -${s.discountCOP.toLocaleString('es-CO')}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDelete(s)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50 transition-colors cursor-pointer"
                        title="Eliminar registro"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Registrar Venta */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateSale}
            className="w-full max-w-lg bg-[#07112B] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Registrar Venta de Licencia NOVA</h3>
                <p className="text-[11px] text-slate-400">
                  Asocia la suscripción a una empresa y activa su plan automáticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Empresa Cliente *</label>
                <select
                  required
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  <option value="">-- Seleccionar empresa --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Plan Comercial</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value as PlanId)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  <option value="plan-essential">NOVA Essential</option>
                  <option value="plan-business">NOVA Business</option>
                  <option value="plan-enterprise">NOVA Enterprise</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Ciclo</label>
                <select
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value as PlatformBillingCadence)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  <option value="monthly">Mensual (30 días)</option>
                  <option value="yearly">Anual (365 días)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Tipo de Venta</label>
                <select
                  value={saleType}
                  onChange={(e) => setSaleType(e.target.value as PlatformSaleType)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold"
                >
                  <option value="new_subscription">Nueva Suscripción</option>
                  <option value="renewal">Renovación</option>
                  <option value="upgrade">Upgrade de Plan</option>
                </select>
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
                <label className="block font-bold text-slate-300 mb-1">Descuento (COP)</label>
                <input
                  type="number"
                  min={0}
                  value={discountCOP}
                  onChange={(e) => setDiscountCOP(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-emerald-300 mb-1">Total a Cobrar (COP) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={amountCOP}
                  onChange={(e) => setAmountCOP(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-emerald-500/50 text-emerald-300 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Referencia / Comprobante</label>
                <input
                  type="text"
                  placeholder="Ej. TRF-88421"
                  value={gatewayRef}
                  onChange={(e) => setGatewayRef(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Canal / Cupón</label>
                <input
                  type="text"
                  placeholder="Ej. LANZAMIENTO20"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-300 mb-1">Notas</label>
                <input
                  type="text"
                  placeholder="Observaciones comerciales..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input type="checkbox" checked={activateSub} onChange={(e) => setActivateSub(e.target.checked)} />
                <span>Activar / renovar inmediatamente el plan en la empresa</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input type="checkbox" checked={recordPayment} onChange={(e) => setRecordPayment(e.target.checked)} />
                <span>Registrar pago aprobado en Pagos Recibidos</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                <input type="checkbox" checked={generateInvoice} onChange={(e) => setGenerateInvoice(e.target.checked)} />
                <span>Emitir automáticamente Factura / Cuenta de Cobro NOVA</span>
              </label>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#186FFF] to-[#8F50FF] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Guardando...' : 'Guardar Venta'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
