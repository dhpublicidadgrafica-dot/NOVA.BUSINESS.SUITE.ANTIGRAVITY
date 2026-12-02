import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { CompanySettings } from '@/src/types';
import { 
  getCompanySettings, 
  updateCompanySettings, 
  subscribeToSettings, 
  DEFAULT_SETTINGS,
  DEFAULT_PROJECT_STATUSES,
  sanitizeLegacyCompanyName,
  sanitizeLegacyTagline,
  sanitizeLegacyLogo
} from '@/src/services/settingsService';
import { ProjectCustomStatus } from '@/src/types';
import { useTenant } from '@/src/context/TenantContext';
import { normalizeLogoUrl } from '@/src/components/common/BrandLogo';

export interface BrandColorPreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  sidebarColor: string;
}

export const BRAND_PRESETS: BrandColorPreset[] = [
  {
    id: 'nova_suite',
    name: 'NOVA BUSINESS SUITE (Oficial)',
    description: 'Identidad oficial: Azul Cobalto Eléctrico, Cian Vibrante y Azul Noche Profundo',
    primaryColor: '#0284C7',
    secondaryColor: '#06B6D4',
    sidebarColor: '#0B192C'
  },
  {
    id: 'cyan_graphic',
    name: 'Cian & Azul Gráfico',
    description: 'Identidad visual moderna y vibrante para estudios creativos y agencias',
    primaryColor: '#0EA5E9',
    secondaryColor: '#22D3EE',
    sidebarColor: '#0C1A33'
  },
  {
    id: 'dh_cmyk',
    name: 'CMYK Creativo (Magenta & Cian)',
    description: 'Estilo vibrante de taller de impresión y artes gráficas',
    primaryColor: '#00ADB5',
    secondaryColor: '#E11D48',
    sidebarColor: '#0F172A'
  },
  {
    id: 'nova_classic',
    name: 'Nova Business (Azul Real & Índigo)',
    description: 'Elegancia corporativa empresarial clásica',
    primaryColor: '#2563EB',
    secondaryColor: '#4F46E5',
    sidebarColor: '#0A1F44'
  },
  {
    id: 'emerald_studio',
    name: 'Verde Esmeralda & Menta',
    description: 'Enfoque moderno, fresco y financiero',
    primaryColor: '#059669',
    secondaryColor: '#10B981',
    sidebarColor: '#064E3B'
  },
  {
    id: 'neon_purple',
    name: 'Púrpura Neón & Violeta',
    description: 'Agencia digital creativa y branding publicitario',
    primaryColor: '#7C3AED',
    secondaryColor: '#EC4899',
    sidebarColor: '#1E1B4B'
  },
  {
    id: 'amber_sunset',
    name: 'Ámbar & Naranja Fuego',
    description: 'Enérgico, dinámico y de alto impacto visual',
    primaryColor: '#EA580C',
    secondaryColor: '#F59E0B',
    sidebarColor: '#18181B'
  }
];

interface BrandContextType {
  settings: CompanySettings;
  companyName: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  sidebarColor: string;
  tagline: string;
  projectStatuses: ProjectCustomStatus[];
  updateBrand: (updates: Partial<CompanySettings>) => Promise<void>;
  updateProjectStatuses: (statuses: ProjectCustomStatus[]) => Promise<void>;
  resetProjectStatuses: () => Promise<void>;
  getStatusInfo: (statusId: string) => ProjectCustomStatus | undefined;
  isCompletedStatus: (statusId: string) => boolean;
  isCanceledStatus: (statusId: string) => boolean;
  isInProgressStatus: (statusId: string) => boolean;
  uploadLogoFile: (file: File) => Promise<string>;
  removeLogo: () => Promise<void>;
  applyPreset: (presetId: string) => Promise<void>;
  presets: BrandColorPreset[];
}

const BrandContext = createContext<BrandContextType | undefined>(undefined);

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentCompany } = useTenant();
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_SETTINGS);

  const activeCompanyId = currentCompany?.id || 'comp-dh-publicidad';

  useEffect(() => {
    const unsub = subscribeToSettings((newSettings) => {
      const rawLogo = newSettings.logo && newSettings.logo.trim() !== '' 
        ? newSettings.logo 
        : DEFAULT_SETTINGS.logo;
      const sanitizedLogo = sanitizeLegacyLogo(rawLogo);
      const resolvedLogo = normalizeLogoUrl(sanitizedLogo);
      setSettings({
        ...newSettings,
        companyId: activeCompanyId,
        logo: resolvedLogo,
        logoType: resolvedLogo ? 'custom' : newSettings.logoType
      });
    }, activeCompanyId);

    return () => unsub();
  }, [activeCompanyId]);

  // Apply CSS custom properties dynamically to root document
  useEffect(() => {
    const root = document.documentElement;
    const primary = settings.primaryColor || '#0284C7';
    const secondary = settings.secondaryColor || '#06B6D4';
    const sidebar = settings.sidebarColor || '#0B192C';

    root.style.setProperty('--brand-primary', primary);
    root.style.setProperty('--brand-secondary', secondary);
    root.style.setProperty('--brand-sidebar', sidebar);
  }, [settings.primaryColor, settings.secondaryColor, settings.sidebarColor]);

  const updateBrand = useCallback(async (updates: Partial<CompanySettings>) => {
    setSettings(prev => ({ ...prev, ...updates, companyId: activeCompanyId }));
    await updateCompanySettings({ ...updates, companyId: activeCompanyId }, activeCompanyId);
  }, [activeCompanyId]);

  const uploadLogoFile = useCallback(async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      // Validate file
      if (!file.type.startsWith('image/')) {
        reject(new Error('El archivo debe ser una imagen válida (PNG, JPG, SVG o WebP)'));
        return;
      }

      if (file.size > 3 * 1024 * 1024) {
        reject(new Error('El archivo de imagen no debe superar los 3 MB'));
        return;
      }

      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result as string;
        await updateBrand({
          logo: dataUrl,
          logoType: 'custom'
        });
        resolve(dataUrl);
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen'));
      reader.readAsDataURL(file);
    });
  }, [updateBrand]);

  const removeLogo = useCallback(async () => {
    await updateBrand({
      logo: '',
      logoType: 'vector_dh'
    });
  }, [updateBrand]);

  const applyPreset = useCallback(async (presetId: string) => {
    const preset = BRAND_PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    await updateBrand({
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      sidebarColor: preset.sidebarColor
    });
  }, [updateBrand]);

  const projectStatuses: ProjectCustomStatus[] = React.useMemo(() => {
    if (settings.projectStatuses && settings.projectStatuses.length > 0) {
      return [...settings.projectStatuses].sort((a, b) => a.order - b.order);
    }
    return DEFAULT_PROJECT_STATUSES;
  }, [settings.projectStatuses]);

  const updateProjectStatuses = useCallback(async (newStatuses: ProjectCustomStatus[]) => {
    await updateBrand({ projectStatuses: newStatuses });
  }, [updateBrand]);

  const resetProjectStatuses = useCallback(async () => {
    await updateBrand({ projectStatuses: DEFAULT_PROJECT_STATUSES });
  }, [updateBrand]);

  const getStatusInfo = useCallback((statusId: string) => {
    return projectStatuses.find(
      s => s.id === statusId || s.name.toLowerCase() === statusId.toLowerCase()
    );
  }, [projectStatuses]);

  const isCompletedStatus = useCallback((statusId: string) => {
    const s = getStatusInfo(statusId);
    if (s) return s.category === 'completed';
    return statusId === 'TERMINADO' || statusId === 'ENTREGADO';
  }, [getStatusInfo]);

  const isCanceledStatus = useCallback((statusId: string) => {
    const s = getStatusInfo(statusId);
    if (s) return s.category === 'canceled';
    return statusId === 'CANCELADO';
  }, [getStatusInfo]);

  const isInProgressStatus = useCallback((statusId: string) => {
    const s = getStatusInfo(statusId);
    if (s) return s.category === 'in_progress';
    return !isCompletedStatus(statusId) && !isCanceledStatus(statusId);
  }, [getStatusInfo, isCompletedStatus, isCanceledStatus]);

  const rawCompanyName = currentCompany?.name || settings.companyName || 'NOVA BUSINESS SUITE';
  const effectiveCompanyName = sanitizeLegacyCompanyName(rawCompanyName);
  const effectiveTagline = sanitizeLegacyTagline(settings.tagline, effectiveCompanyName);

  const value: BrandContextType = {
    settings,
    companyName: effectiveCompanyName,
    logoUrl: settings.logo || '/logo.png',
    primaryColor: settings.primaryColor || '#0284C7',
    secondaryColor: settings.secondaryColor || '#06B6D4',
    sidebarColor: settings.sidebarColor || '#0B192C',
    tagline: effectiveTagline,
    projectStatuses,
    updateBrand,
    updateProjectStatuses,
    resetProjectStatuses,
    getStatusInfo,
    isCompletedStatus,
    isCanceledStatus,
    isInProgressStatus,
    uploadLogoFile,
    removeLogo,
    applyPreset,
    presets: BRAND_PRESETS
  };

  return (
    <BrandContext.Provider value={value}>
      {children}
    </BrandContext.Provider>
  );
};

const DEFAULT_BRAND_FALLBACK: BrandContextType = {
  settings: DEFAULT_SETTINGS,
  companyName: 'NOVA BUSINESS SUITE',
  logoUrl: '/logo.png',
  primaryColor: '#0284C7',
  secondaryColor: '#06B6D4',
  sidebarColor: '#0B192C',
  tagline: 'Suite de Control Empresarial & Financiero',
  projectStatuses: DEFAULT_PROJECT_STATUSES,
  updateBrand: async () => {},
  updateProjectStatuses: async () => {},
  resetProjectStatuses: async () => {},
  getStatusInfo: (statusId: string) => DEFAULT_PROJECT_STATUSES.find(s => s.id === statusId || s.name.toLowerCase() === statusId.toLowerCase()),
  isCompletedStatus: (statusId: string) => statusId === 'TERMINADO' || statusId === 'ENTREGADO',
  isCanceledStatus: (statusId: string) => statusId === 'CANCELADO',
  isInProgressStatus: (statusId: string) => statusId !== 'TERMINADO' && statusId !== 'ENTREGADO' && statusId !== 'CANCELADO',
  uploadLogoFile: async () => '',
  removeLogo: async () => {},
  applyPreset: async () => {},
  presets: BRAND_PRESETS
};

export const useBrand = () => {
  const context = useContext(BrandContext);
  if (!context) {
    return DEFAULT_BRAND_FALLBACK;
  }
  return context;
};

export const useProjectStatuses = () => {
  const brand = useBrand();
  return {
    projectStatuses: brand.projectStatuses,
    updateProjectStatuses: brand.updateProjectStatuses,
    resetProjectStatuses: brand.resetProjectStatuses,
    getStatusInfo: brand.getStatusInfo,
    isCompletedStatus: brand.isCompletedStatus,
    isCanceledStatus: brand.isCanceledStatus,
    isInProgressStatus: brand.isInProgressStatus
  };
};
