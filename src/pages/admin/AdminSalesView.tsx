import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';

export const AdminSalesView: React.FC = () => {
  return (
    <AdminModulePlaceholder
      title="Ventas de la Plataforma NOVA"
      category="Ingresos SaaS de la Suite"
      description="Registro comercial central de licencias vendidas, renovaciones de suscripción y altas corporativas de la plataforma NOVA. Completamente aislado de las ventas operativas de proyectos de cada cliente."
      icon={ShoppingBag}
      targetCollection="nova_platform_sales"
      plannedSchemaFields={[
        'id',
        'companyId',
        'companyName',
        'planId',
        'amountCOP',
        'billingCadence (monthly | yearly)',
        'saleType (new_subscription | renewal | upgrade)',
        'salesChannel (self_service | enterprise_rep)',
        'promoCodeApplied',
        'createdAt'
      ]}
      plannedFeatures={[
        'Historial de conversiones desde prueba gratuita a plan de pago.',
        'Métricas de adquisición (CAC), valor de vida del cliente (LTV) y Churn mensual.',
        'Gestión de cupones y descuentos promocionales de la plataforma NOVA.',
        'Integración con pasarela de cobro Wompi/Stripe para comisiones automáticas.',
        'Descarga de reportes de ventas comerciales en formato Excel y CSV.'
      ]}
      statusLabel="Módulo en fase de integración (Próxima etapa)"
      actionText="Ver Planes y Tarifas"
      actionPath="/admin/plans"
    />
  );
};
