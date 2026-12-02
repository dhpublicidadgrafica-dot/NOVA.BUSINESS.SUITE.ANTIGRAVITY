import React from 'react';
import { AppModuleId } from '@/src/types';
import { useTenant } from '@/src/context/TenantContext';
import { LockedModuleScreen } from './LockedModuleScreen';
import { LoadingState } from './LoadingState';

interface PlanGuardProps {
  moduleId: AppModuleId;
  children: React.ReactNode;
}

export const PlanGuard: React.FC<PlanGuardProps> = ({ moduleId, children }) => {
  const { hasAccess, loadingTenant } = useTenant();

  if (loadingTenant) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Verificando suscripción empresarial..." />
      </div>
    );
  }

  if (!hasAccess(moduleId)) {
    return <LockedModuleScreen moduleId={moduleId} />;
  }

  return <>{children}</>;
};
