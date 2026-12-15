import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { doc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { 
  Company, 
  Membership, 
  Plan, 
  PlanId, 
  Subscription, 
  AppModuleId,
  CompanyRoleConfig,
  RoleActionPermissions
} from '@/src/types';
import { useAuth, isSuperAdminEmail, PRIMARY_SUPERADMIN_UID } from './AuthContext';
import { 
  fetchPlans, 
  getLocalPlans, 
  DEFAULT_PLANS,
  getUserMemberships, 
  getCompanyById, 
  getCompanySubscription, 
  hasModuleAccess, 
  canAddUser, 
  DEFAULT_INITIAL_COMPANY,
  SUPERADMIN_OFFICIAL_COMPANY_ID,
  ensureSuperAdminOfficialCompany,
  fetchAllCompanies,
  saveCompanyRole,
  deleteCompanyRole,
  resetCompanyRoles,
  subscribeToCompanyRoles,
  DEFAULT_COMPANY_ROLES
} from '@/src/services/saasService';
import { clearOperationalCaches } from '@/src/services/localDataStore';

interface TenantContextType {
  currentCompany: Company | null;
  currentMembership: Membership | null;
  currentPlan: Plan | null;
  currentSubscription: Subscription | null;
  userCompanies: Company[];
  loadingTenant: boolean;
  switchCompany: (companyId: string) => Promise<void>;
  hasAccess: (moduleId: AppModuleId) => boolean;
  canInviteMoreUsers: () => Promise<{ allowed: boolean; currentCount: number; maxUsers: number }>;
  refreshTenant: () => Promise<void>;
  isSuperAdmin: boolean;
  
  // Custom Roles & Permissions (RBAC)
  roles: CompanyRoleConfig[];
  currentRoleConfig: CompanyRoleConfig | null;
  hasPermission: (action: keyof RoleActionPermissions) => boolean;
  hasModulePermission: (moduleId: AppModuleId) => boolean;
  saveRole: (role: CompanyRoleConfig) => Promise<void>;
  deleteRole: (roleId: string, reassignTo?: string) => Promise<void>;
  resetRoles: () => Promise<void>;
  getRoleById: (roleId: string) => CompanyRoleConfig | undefined;

  // 15 Days Free Trial & Automatic Expiration
  isTrialExpired: boolean;
  daysRemainingInTrial: number;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

const ACTIVE_COMPANY_KEY = 'nova_active_company_id';
const SUPERADMIN_EXPLICIT_COMPANY_KEY = 'nova_superadmin_explicit_company';

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, firebaseUser } = useAuth();
  const [currentCompany, setCurrentCompany] = useState<Company | null>(null);
  const [currentMembership, setCurrentMembership] = useState<Membership | null>(null);
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null);
  const [userCompanies, setUserCompanies] = useState<Company[]>([]);
  const [loadingTenant, setLoadingTenant] = useState<boolean>(true);

  // Autorización de SuperAdmin en TenantContext: valida email oficial de transición y rol de plataforma
  const isSuperAdmin = Boolean(
    (user?.id === PRIMARY_SUPERADMIN_UID || isSuperAdminEmail(user?.email)) &&
    isSuperAdminEmail(user?.email) &&
    (user?.platformRole === 'SUPERADMIN_GLOBAL' || user?.isSuperAdmin)
  );

  const loadTenantData = useCallback(async () => {
    if (!user) {
      setCurrentCompany(null);
      setCurrentMembership(null);
      setCurrentPlan(null);
      setCurrentSubscription(null);
      setUserCompanies([]);
      setLoadingTenant(false);
      return;
    }

    try {
      setLoadingTenant(true);

      // 1. Fetch available plans
      const plans = await fetchPlans();

      // 2. Fetch memberships for current user (passing both UID and email)
      const memberships = await getUserMemberships(user.id, user.email);

      // 3. Resolve companies from memberships
      const companiesList: Company[] = [];
      for (const m of memberships) {
        const comp = await getCompanyById(m.companyId);
        if (comp && !companiesList.some(c => c.id === comp.id)) {
          companiesList.push(comp);
        }
      }

      // If user has a currentCompanyId on profile and not in list, try to fetch it
      if (user.currentCompanyId && !companiesList.some(c => c.id === user.currentCompanyId)) {
        const directComp = await getCompanyById(user.currentCompanyId);
        if (directComp) {
          companiesList.push(directComp);
        }
      }

      // Para el SuperAdmin Global:
      // 1) Garantiza su propia cuenta corporativa oficial "NOVA SUITE" (Plan Enterprise, 100% aislada de clientes/demos)
      // 2) Permite acceder opcionalmente a empresas clientes solo cuando el SuperAdmin cambia explícitamente de workspace
      let officialNovaCompany: Company | null = null;
      if (isSuperAdmin) {
        try {
          officialNovaCompany = await ensureSuperAdminOfficialCompany(user.id, user.email, user.displayName);
          if (officialNovaCompany) {
            const idx = companiesList.findIndex(c => c.id === officialNovaCompany!.id);
            if (idx >= 0) {
              companiesList.splice(idx, 1);
            }
            companiesList.unshift(officialNovaCompany);
          }
        } catch (err) {
          console.warn('No se pudo inicializar cuenta corporativa NOVA SUITE:', err);
        }

        try {
          const allComps = await fetchAllCompanies();
          for (const ac of allComps) {
            if (!companiesList.some(c => c.id === ac.id)) {
              companiesList.push(ac);
            }
          }
        } catch {
          // fallback silencioso
        }
      }

      setUserCompanies(companiesList);

      // 4. Determine active company strictly scoped to the user's available companies
      let targetCompany: Company | undefined = undefined;

      if (isSuperAdmin) {
        // Por defecto el SuperAdmin SIEMPRE inicia en su propia cuenta corporativa NOVA SUITE (Enterprise),
        // nunca cae por accidente en una empresa cliente o demo como AGENIA SMART SOLUTIONS.
        const explicitSwitchId = sessionStorage.getItem(SUPERADMIN_EXPLICIT_COMPANY_KEY);
        if (explicitSwitchId && companiesList.some(c => c.id === explicitSwitchId)) {
          targetCompany = companiesList.find(c => c.id === explicitSwitchId);
        } else if (officialNovaCompany) {
          targetCompany = officialNovaCompany;
        } else if (companiesList.length > 0) {
          targetCompany = companiesList[0];
        }
      } else {
        const savedCompanyId = localStorage.getItem(ACTIVE_COMPANY_KEY);
        if (savedCompanyId && companiesList.some(c => c.id === savedCompanyId)) {
          targetCompany = companiesList.find(c => c.id === savedCompanyId);
        } else if (user.currentCompanyId && companiesList.some(c => c.id === user.currentCompanyId)) {
          targetCompany = companiesList.find(c => c.id === user.currentCompanyId);
        } else if (companiesList.length > 0) {
          targetCompany = companiesList[0];
        }
      }

      if (targetCompany) {
        setCurrentCompany(targetCompany);
        localStorage.setItem(ACTIVE_COMPANY_KEY, targetCompany.id);
        window.dispatchEvent(new CustomEvent('nova_company_switched', { detail: { companyId: targetCompany.id } }));
      } else {
        setCurrentCompany(null);
      }

      // 5. Match membership
      if (targetCompany) {
        const matchedMembership = memberships.find(m => m.companyId === targetCompany.id);
        if (matchedMembership) {
          setCurrentMembership(matchedMembership);
        } else if (isSuperAdmin) {
          // El SuperAdmin global tiene acceso administrativo total sin requerir membresía de empresa
          setCurrentMembership(null);
        } else {
          setCurrentMembership({
            id: `mem_${user.id}_${targetCompany.id}`,
            companyId: targetCompany.id,
            uid: user.id,
            email: user.email,
            displayName: user.displayName,
            role: (user.role as any) || 'ADMINISTRADOR',
            status: 'active',
            joinedAt: targetCompany.createdAt
          });
        }

        // 6. Subscription & Plan
        const sub = await getCompanySubscription(targetCompany.id);
        setCurrentSubscription(sub);

        const activePlanId: PlanId = sub?.planId || targetCompany.planId || 'plan-business';
        const matchedPlan = 
          plans.find(p => p.planId === activePlanId) || 
          getLocalPlans().find(p => p.planId === activePlanId) || 
          DEFAULT_PLANS.find(p => p.planId === activePlanId) || 
          DEFAULT_PLANS[0];
        setCurrentPlan(matchedPlan);
      } else {
        setCurrentMembership(null);
        setCurrentSubscription(null);
        setCurrentPlan(plans[1] || getLocalPlans()[1]);
      }

    } catch (error) {
      console.warn('Error loading tenant context, applying fallback:', error);
      if (isSuperAdmin) {
        setCurrentCompany(DEFAULT_INITIAL_COMPANY);
      }
      const fallbackPlans = getLocalPlans();
      setCurrentPlan(fallbackPlans[1]);
    } finally {
      setLoadingTenant(false);
    }
  }, [user, isSuperAdmin]);

  useEffect(() => {
    loadTenantData();
  }, [loadTenantData]);

  // Real-time synchronization for current company & subscription across mobile, tablet, and desktop
  const activeCompanyId = currentCompany?.id;
  useEffect(() => {
    if (!activeCompanyId) return;

    const unsubCompany = subscribeWhenAuthenticated(() =>
      onSnapshot(
        doc(db, 'companies', activeCompanyId),
        (snap) => {
          if (!snap.exists()) return;
          const updated = { id: snap.id, ...snap.data() } as Company;
          setCurrentCompany(updated);
          setUserCompanies((prev) =>
            prev.some((c) => c.id === updated.id)
              ? prev.map((c) => (c.id === updated.id ? updated : c))
              : prev
          );
        },
        (err) => console.warn('Company realtime listener fallback:', err)
      )
    );

    const unsubSub = subscribeWhenAuthenticated(() =>
      onSnapshot(
        query(collection(db, 'subscriptions'), where('companyId', '==', activeCompanyId)),
        (snap) => {
          if (snap.empty && snap.metadata.fromCache) return;
          if (!snap.empty) {
            const sub = { id: snap.docs[0].id, ...snap.docs[0].data() } as Subscription;
            setCurrentSubscription(sub);
          }
        },
        (err) => console.warn('Subscription realtime listener fallback:', err)
      )
    );

    return () => {
      unsubCompany();
      unsubSub();
    };
  }, [activeCompanyId]);

  // Real-time synchronization for the active commercial plan
  const activePlanId: PlanId | undefined =
    currentSubscription?.planId || currentCompany?.planId || currentPlan?.planId;
  useEffect(() => {
    if (!activePlanId) return;

    const unsubPlan = subscribeWhenAuthenticated(() =>
      onSnapshot(
        doc(db, 'plans', activePlanId),
        (snap) => {
          if (!snap.exists()) return;
          const livePlan = { planId: snap.id, ...snap.data() } as Plan;
          setCurrentPlan(livePlan);
        },
        (err) => console.warn('Plan realtime listener fallback:', err)
      )
    );

    return () => unsubPlan();
  }, [activePlanId]);

  const switchCompany = async (companyId: string) => {
    // Wipe previous tenant's cached operational records from localStorage immediately
    clearOperationalCaches();
    localStorage.setItem(ACTIVE_COMPANY_KEY, companyId);
    if (isSuperAdmin) {
      if (companyId === SUPERADMIN_OFFICIAL_COMPANY_ID) {
        sessionStorage.removeItem(SUPERADMIN_EXPLICIT_COMPANY_KEY);
      } else {
        sessionStorage.setItem(SUPERADMIN_EXPLICIT_COMPANY_KEY, companyId);
      }
    }
    const immediateTarget = userCompanies.find(c => c.id === companyId);
    if (immediateTarget) {
      setCurrentCompany(immediateTarget);
    }
    window.dispatchEvent(new CustomEvent('nova_company_switched', { detail: { companyId } }));
    await loadTenantData();
  };

  const hasAccess = (moduleId: AppModuleId): boolean => {
    if (!currentPlan) return true; // Fail safe
    return hasModuleAccess(currentPlan.planId, moduleId);
  };

  const canInviteMoreUsers = async () => {
    if (!currentCompany || !currentPlan) {
      return { allowed: true, currentCount: 1, maxUsers: 5 };
    }
    return canAddUser(currentCompany.id, currentPlan.planId);
  };

  // Roles state & subscription
  const [roles, setRoles] = useState<CompanyRoleConfig[]>(DEFAULT_COMPANY_ROLES);

  useEffect(() => {
    if (!currentCompany?.id) return;
    const unsub = subscribeToCompanyRoles(currentCompany.id, (loadedRoles) => {
      setRoles(loadedRoles);
    });
    return () => unsub();
  }, [currentCompany?.id]);

  const currentRoleConfig = useMemo(() => {
    if (!currentMembership?.role) return roles.find(r => r.id === 'ADMINISTRADOR') || roles[0] || null;
    return roles.find(r => r.id === currentMembership.role || r.id.toLowerCase() === currentMembership.role.toLowerCase()) || roles[0] || null;
  }, [currentMembership?.role, roles]);

  const hasPermission = useCallback((action: keyof RoleActionPermissions): boolean => {
    if (isSuperAdmin) return true;
    if (currentMembership?.role === 'ADMINISTRADOR' || currentRoleConfig?.id === 'ADMINISTRADOR' || currentRoleConfig?.isSystem) {
      return true;
    }
    if (!currentRoleConfig) return true; // Fail safe
    return !!currentRoleConfig.permissions.actions[action];
  }, [isSuperAdmin, currentMembership?.role, currentRoleConfig]);

  // 15-day Free Trial Calculation & Automatic App Deactivation
  const isTrialExpired = useMemo(() => {
    if (isSuperAdmin) return false; // SuperAdmin is never deactivated
    if (!currentCompany) return false;

    // Check if company was manually suspended by superadmin
    if (currentCompany.status === 'suspended') return true;

    // If subscription is paid and active (non-trial)
    if (currentSubscription?.status === 'active' && currentSubscription?.provider !== 'free_trial') {
      return false;
    }

    // Check 15-day trial period
    const trialEndStr = currentCompany.trialEndsAt || currentSubscription?.currentPeriodEnd;
    if (!trialEndStr) return false;

    return Date.now() > new Date(trialEndStr).getTime();
  }, [isSuperAdmin, currentCompany, currentSubscription]);

  const daysRemainingInTrial = useMemo(() => {
    if (!currentCompany) return 15;
    const trialEndStr = currentCompany.trialEndsAt || currentSubscription?.currentPeriodEnd;
    if (!trialEndStr) return 15;
    const diffMs = new Date(trialEndStr).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(0, days);
  }, [currentCompany, currentSubscription]);

  const hasModulePermission = useCallback((moduleId: AppModuleId): boolean => {
    // If the 15-day trial has expired, automatically deactivate operational modules
    if (isTrialExpired && moduleId !== 'settings') {
      return false;
    }

    // 1. Must satisfy commercial subscription plan
    if (!hasAccess(moduleId)) {
      return false;
    }
    if (isSuperAdmin) return true;
    if (currentMembership?.role === 'ADMINISTRADOR' || currentRoleConfig?.id === 'ADMINISTRADOR') {
      return true;
    }
    if (!currentRoleConfig) return true;

    // Map AppModuleId to RoleModulePermissions
    const modMap: Record<AppModuleId, keyof import('@/src/types').RoleModulePermissions> = {
      'dashboard': 'dashboard',
      'projects': 'projects',
      'sales': 'invoices',
      'clients': 'clients',
      'invoices': 'invoices',
      'payments': 'payments',
      'expenses': 'expenses',
      'monthly-expenses': 'monthlyExpenses',
      'balance': 'balance',
      'inventory': 'inventory',
      'reports': 'reports',
      'settings': 'settings',
      'settings-advanced': 'settings'
    };

    const permKey = modMap[moduleId];
    if (permKey && currentRoleConfig.permissions.modules[permKey] !== undefined) {
      return !!currentRoleConfig.permissions.modules[permKey];
    }
    return true;
  }, [hasAccess, isSuperAdmin, currentMembership?.role, currentRoleConfig, isTrialExpired]);

  const saveRole = useCallback(async (role: CompanyRoleConfig) => {
    if (!currentCompany?.id) return;
    await saveCompanyRole(currentCompany.id, role, user?.email || 'Administrador');
  }, [currentCompany?.id, user?.email]);

  const deleteRole = useCallback(async (roleId: string, reassignTo?: string) => {
    if (!currentCompany?.id) return;
    await deleteCompanyRole(currentCompany.id, roleId, reassignTo, user?.email || 'Administrador');
  }, [currentCompany?.id, user?.email]);

  const resetRoles = useCallback(async () => {
    if (!currentCompany?.id) return;
    await resetCompanyRoles(currentCompany.id, user?.email || 'Administrador');
  }, [currentCompany?.id, user?.email]);

  const getRoleById = useCallback((roleId: string) => {
    return roles.find(r => r.id === roleId || r.id.toLowerCase() === roleId.toLowerCase());
  }, [roles]);

  return (
    <TenantContext.Provider
      value={{
        currentCompany,
        currentMembership,
        currentPlan,
        currentSubscription,
        userCompanies,
        loadingTenant,
        switchCompany,
        hasAccess,
        canInviteMoreUsers,
        refreshTenant: loadTenantData,
        isSuperAdmin,
        roles,
        currentRoleConfig,
        hasPermission,
        hasModulePermission,
        saveRole,
        deleteRole,
        resetRoles,
        getRoleById,
        isTrialExpired,
        daysRemainingInTrial
      }}
    >
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};
