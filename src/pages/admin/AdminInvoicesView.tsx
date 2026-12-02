import React from 'react';
import { Receipt } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminInvoicesView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Facturación de Licencias de la Plataforma NOVA"
      category="Facturación Central SaaS"
      description="Emisión, timbrado tributario y archivo digital de facturas de venta generadas por NOVA hacia las empresas suscriptoras por concepto del uso del software en la nube."
      icon={Receipt}
      targetCollection="nova_platform_invoices"
      plannedSchemaFields={[
        'id',
        'invoiceNumber',
        'companyId',
        'taxIdCustomer',
        'legalNameCustomer',
        'subtotalCOP',
        'taxIVA19',
        'totalCOP',
        'dianResolutionNumber',
        'cufeIdentifier',
        'xmlStorageUrl',
        'pdfStorageUrl',
        'issuedAt'
      ]}
      plannedFeatures={[
        'Generación de factura electrónica con resolución DIAN para Colombia.',
        'Envío automático de XML y representación gráfica PDF al correo del cliente.',
        'Notas crédito y ajustes por cambios de plan a mitad de período (Prorrateo).',
        'Descarga masiva de facturas para la contabilidad central de NOVA.',
        'Cumplimiento con requisitos fiscales de software como servicio (SaaS).'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Pagos Recibidos"
      actionPath="/admin/payments"
    />
  );
};
