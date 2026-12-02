import React from 'react';
import { PieChart } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminFinancesView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Ingresos y Gastos Propios de NOVA"
      category="Economía de la Plataforma"
      description="Control financiero interno de los costos de operación de NOVA BUSINESS SUITE: consumo de Firebase/Google Cloud, dominios, infraestructura, pasarelas de pago, soporte y nómina técnica."
      icon={PieChart}
      targetCollection="nova_platform_expenses"
      plannedSchemaFields={[
        'id',
        'expenseCategory (cloud_infrastructure | domains_ssl | payment_gateway_fees | dev_payroll | marketing)',
        'providerName (Google Cloud | Firebase | Vercel | Wompi | Twilio)',
        'amountCOP',
        'currencyOriginal (USD | COP)',
        'exchangeRateTRM',
        'paidAt',
        'fiscalReceiptUrl',
        'notes'
      ]}
      plannedFeatures={[
        'Registro de costos directos de la nube (Firestore reads/writes, Firebase Auth, hosting).',
        'Cálculo del Costo por Inquilino (Cost per Tenant) para medir rentabilidad unitaria.',
        'Presupuesto mensual de desarrollo y mantenimiento de software.',
        'Conciliación de comisiones retenidas por pasarelas de pago.',
        'Gráficos de estructura de costos fijos vs variables de la plataforma.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Balance General"
      actionPath="/admin/balance"
    />
  );
};
