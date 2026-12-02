import React from 'react';
import { DollarSign } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminPaymentsView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Pagos Recibidos por Suscripciones"
      category="Recaudos de Plataforma"
      description="Consolidación de pagos y transacciones bancarias procesadas por concepto de mensualidades y anualidades de las empresas clientes de NOVA BUSINESS SUITE."
      icon={DollarSign}
      targetCollection="nova_platform_payments"
      plannedSchemaFields={[
        'id',
        'companyId',
        'subscriptionId',
        'amountPaidCOP',
        'gatewayTransactionId',
        'paymentMethod (credit_card | pse | bancolombia | wire)',
        'paymentStatus (approved | pending | declined)',
        'receivedAt',
        'invoiceReference'
      ]}
      plannedFeatures={[
        'Conciliación automática de webhooks de pasarela de pago (Wompi, PSE, tarjetas).',
        'Carga manual de comprobantes de transferencia bancaria corporativa.',
        'Emisión de recibo digital de pago y notificación inmediata al administrador de la empresa.',
        'Filtro por método de pago, rango de fechas y estado de aprobación bancaria.',
        'Auditoría de dispersión de fondos y comisiones de pasarela.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Suscripciones"
      actionPath="/admin/subscriptions"
    />
  );
};
