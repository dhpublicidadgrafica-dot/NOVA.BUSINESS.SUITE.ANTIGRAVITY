import React from 'react';
import { BarChart3 } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminBalanceView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Balance Mensual y Reportes Financieros de NOVA"
      category="Estados Financieros Centrales"
      description="Estado de resultados integral (P&L) de la plataforma NOVA: Ingresos Recurrentes Mensuales (MRR), Ingresos Recurrentes Anuales (ARR), margen bruto de software y utilidad neta operativa."
      icon={BarChart3}
      targetCollection="nova_financial_summaries"
      plannedSchemaFields={[
        'id',
        'fiscalYearMonth (e.g. 2026-03)',
        'grossSubscriptionRevenueCOP',
        'discountsAppliedCOP',
        'netRevenueCOP',
        'cloudInfraCostsCOP',
        'paymentProcessingFeesCOP',
        'grossMarginPercent',
        'operatingProfitCOP',
        'generatedAt'
      ]}
      plannedFeatures={[
        'Estado de pérdidas y ganancias mensual consolidado para socios y directivos.',
        'Métricas SaaS canónicas: MRR, ARR, Quick Ratio, Magic Number y Net Dollar Retention.',
        'Proyección de punto de equilibrio (Break-Even) y flujo de caja libre.',
        'Exportación formal de balances a PDF con membrete corporativo de NOVA.',
        'Comparativo histórico mes a mes y tasa de crecimiento interanual.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Dashboard Global"
      actionPath="/admin/dashboard"
    />
  );
};
