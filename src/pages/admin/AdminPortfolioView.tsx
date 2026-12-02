import React from 'react';
import { Clock } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminPortfolioView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Cartera y Cobranza de Suscripciones"
      category="Gestión de Cartera de Plataforma"
      description="Control de empresas con pagos de suscripción vencidos, cuentas en mora, períodos de gracia activos y automatización de avisos de cobro previo a la suspensión del servicio."
      icon={Clock}
      targetCollection="nova_portfolio_records"
      plannedSchemaFields={[
        'id',
        'companyId',
        'companyName',
        'overdueAmountCOP',
        'daysOverdue',
        'lastReminderSentAt',
        'gracePeriodDaysAllowed',
        'dunningCycleStage (1_notice | 2_warning | 3_suspension_risk)',
        'assignedCollectionAgent'
      ]}
      plannedFeatures={[
        'Tablero de antigüedad de saldos (1 a 15 días, 16 a 30 días, más de 30 días de mora).',
        'Disparador automático de recordatorios por WhatsApp y correo electrónico.',
        'Regla de gracia configurable antes de la suspensión automática del acceso tenant.',
        'Registro de promesas de pago y prórrogas autorizadas por el Super Administrador.',
        'Reporte de riesgo de abandono (Churn Risk) por falta de pago.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Empresas Registradas"
      actionPath="/admin/companies"
    />
  );
};
