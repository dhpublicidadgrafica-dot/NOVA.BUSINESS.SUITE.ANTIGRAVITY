import React from 'react';
import { UserCheck } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminRequestsView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Solicitudes de Registro y Aprobación de Empresas"
      category="Onboarding de Clientes"
      description="Cola de aprobación previa para nuevas empresas registradas mediante el portal público. Permite verificar NIT, validar teléfono de contacto y autorizar o rechazar el alta antes de aprovisionar el espacio de trabajo."
      icon={UserCheck}
      targetCollection="company_requests"
      plannedSchemaFields={[
        'id',
        'companyName',
        'taxId',
        'adminEmail',
        'adminPhone',
        'country',
        'requestedPlanId',
        'verificationStatus (pending | approved | rejected)',
        'reviewedBy',
        'reviewedAt',
        'rejectionReason'
      ]}
      plannedFeatures={[
        'Cola de revisión en tiempo real de registros entrantes desde /register.',
        'Flujo de verificación de NIT/Cédula y razón social en bases de datos empresariales.',
        'Acción de Aprobación en un clic que genera automáticamente el tenant y envía credenciales por email.',
        'Notificaciones por correo al aspirante informando el estado de la solicitud.',
        'Filtro de empresas sospechosas o dominios desechables para prevenir abuso.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Empresas Aprobadas"
      actionPath="/admin/companies"
    />
  );
};
