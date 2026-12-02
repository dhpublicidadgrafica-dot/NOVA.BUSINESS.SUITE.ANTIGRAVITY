import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { CompanySettings, ProjectCustomStatus } from '@/src/types';
import { cleanFirestoreData } from '@/src/utils/cleanData';

export const DEFAULT_PROJECT_STATUSES: ProjectCustomStatus[] = [
  {
    id: 'DISEÑO',
    name: 'Diseño',
    color: '#8B5CF6',
    category: 'in_progress',
    order: 1,
    description: 'Conceptualización, diseño gráfico y bocetos',
    isDefault: true
  },
  {
    id: 'PRODUCCIÓN',
    name: 'Producción',
    color: '#3B82F6',
    category: 'in_progress',
    order: 2,
    description: 'En proceso de fabricación, impresión o ensamblaje'
  },
  {
    id: 'INSTALACIÓN',
    name: 'Instalación',
    color: '#F59E0B',
    category: 'in_progress',
    order: 3,
    description: 'Montaje en sitio o aplicación de materiales'
  },
  {
    id: 'REVISIÓN',
    name: 'Revisión',
    color: '#06B6D4',
    category: 'in_progress',
    order: 4,
    description: 'Control de calidad o ajustes solicitados'
  },
  {
    id: 'TERMINADO',
    name: 'Terminado',
    color: '#14B8A6',
    category: 'completed',
    order: 5,
    description: 'Trabajo terminado en taller listo para entrega'
  },
  {
    id: 'ENTREGADO',
    name: 'Entregado',
    color: '#10B981',
    category: 'completed',
    order: 6,
    description: 'Entregado a conformidad del cliente'
  },
  {
    id: 'CANCELADO',
    name: 'Cancelado',
    color: '#64748B',
    category: 'canceled',
    order: 7,
    description: 'Proyecto cancelado o suspendido definitivamente'
  }
];

export const DEFAULT_SETTINGS: CompanySettings = {
  id: 'company_config',
  companyId: '',
  companyName: 'NOVA BUSINESS SUITE',
  nit: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
  city: '',
  website: '',
  logo: '/logo.png',
  logoType: 'custom',
  primaryColor: '#0284C7', // Azul Cobalto Gráfico
  secondaryColor: '#06B6D4', // Cian Neón Tecnológico
  sidebarColor: '#0B192C', // Azul Noche Profundo Elegante
  tagline: 'Suite de Control Empresarial & Financiero',
  projectStatuses: DEFAULT_PROJECT_STATUSES,
  currency: 'COP',
  updatedAt: new Date().toISOString()
};

const LOCAL_SETTINGS_PREFIX = 'nova_company_settings_';

function getDocId(companyId?: string): string {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  return activeCompanyId === 'comp-dh-publicidad' ? 'company_config' : `settings_${activeCompanyId}`;
}

export function sanitizeLegacyCompanyName(name?: string): string {
  if (!name) return 'NOVA BUSINESS SUITE';
  const trimmed = name.trim();
  if (
    /NOVA\s+BUS+INES+\s+CONTROL\s+SUITE/i.test(trimmed) ||
    /NOVA\s+BUSINESS\s+CONTROL\s+SUITE/i.test(trimmed) ||
    /NOVA\s+BUSINESS\s+CONTROL/i.test(trimmed)
  ) {
    return 'NOVA BUSINESS SUITE';
  }
  return trimmed;
}

export function sanitizeLegacyTagline(tagline?: string, companyName?: string): string {
  if (!tagline) return 'Suite de Control Empresarial & Financiero';
  if (
    tagline === 'Publicidad Gráfica & Control Empresarial' &&
    (/NOVA/i.test(companyName || '') || !companyName)
  ) {
    return 'Suite de Control Empresarial & Financiero';
  }
  return tagline;
}

export function sanitizeLegacyLogo(logo?: string): string {
  if (!logo || !logo.trim()) return '/logo.png';
  if (logo.includes('1um-dapEVFBAh0p0ZU6ZAqC8-2KJBcanc')) return '/logo.png';
  if (logo.startsWith('data:image/') || logo.includes('chameleon')) return '/logo.png';
  return logo;
}

function getCachedSettings(companyId?: string): CompanySettings {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const docId = getDocId(activeCompanyId);
  try {
    const raw = localStorage.getItem(`${LOCAL_SETTINGS_PREFIX}${docId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawLogo = parsed.logo && parsed.logo.trim() !== '' 
        ? parsed.logo 
        : DEFAULT_SETTINGS.logo;
      const effectiveLogo = sanitizeLegacyLogo(rawLogo);
      const sanitizedName = parsed.companyName ? sanitizeLegacyCompanyName(parsed.companyName) : '';
      const sanitizedTagline = sanitizeLegacyTagline(parsed.tagline, sanitizedName);
      return { 
        ...DEFAULT_SETTINGS, 
        ...parsed, 
        id: docId,
        companyId: activeCompanyId,
        companyName: sanitizedName,
        tagline: sanitizedTagline,
        logo: effectiveLogo,
        logoType: effectiveLogo ? 'custom' : parsed.logoType
      };
    }
  } catch (e) {
    // ignore
  }
  return { ...DEFAULT_SETTINGS, id: docId, companyId: activeCompanyId, companyName: '' };
}

function saveCachedSettings(settings: CompanySettings, companyId?: string): void {
  try {
    const activeCompanyId = companyId || settings.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
    const docId = getDocId(activeCompanyId);
    const normalized: CompanySettings = {
      ...settings,
      id: docId,
      companyId: activeCompanyId
    };
    localStorage.setItem(`${LOCAL_SETTINGS_PREFIX}${docId}`, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('nova_brand_settings_updated', { detail: normalized }));
  } catch (e) {
    // ignore
  }
}

export function subscribeToSettings(callback: (settings: CompanySettings) => void, companyId?: string): () => void {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const docId = getDocId(activeCompanyId);
  const initial = getCachedSettings(activeCompanyId);
  callback(initial);

  const handleCustomEvent = (e: any) => {
    if (e.detail && e.detail.companyId === activeCompanyId) {
      callback(e.detail);
    }
  };
  window.addEventListener('nova_brand_settings_updated', handleCustomEvent);

  const unsubscribeSnapshot = subscribeWhenAuthenticated(() => {
    const docRef = doc(db, 'settings', docId);
    return onSnapshot(
      docRef,
      (snapshot) => {
        const fromCache = snapshot.metadata.fromCache;
        if (snapshot.exists()) {
          const rawData = snapshot.data();
          const sanitizedName = rawData.companyName ? sanitizeLegacyCompanyName(rawData.companyName) : '';
          const sanitizedTagline = sanitizeLegacyTagline(rawData.tagline, sanitizedName);
          const sanitizedLogo = sanitizeLegacyLogo(rawData.logo);
          const merged = { 
            ...DEFAULT_SETTINGS, 
            ...rawData,
            id: snapshot.id, 
            companyId: activeCompanyId,
            companyName: sanitizedName,
            tagline: sanitizedTagline,
            logo: sanitizedLogo
          } as CompanySettings;
          saveCachedSettings(merged, activeCompanyId);
          callback(merged);
        } else if (!fromCache) {
          callback({ ...DEFAULT_SETTINGS, id: docId, companyId: activeCompanyId, companyName: '' });
        }
      },
      (error) => {
        console.warn('Realtime settings sync fallback:', error);
      }
    );
  });

  return () => {
    window.removeEventListener('nova_brand_settings_updated', handleCustomEvent);
    unsubscribeSnapshot();
  };
}

export async function getCompanySettings(companyId?: string): Promise<CompanySettings> {
  const activeCompanyId = companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const docId = getDocId(activeCompanyId);
  const cached = getCachedSettings(activeCompanyId);
  try {
    const docRef = doc(db, 'settings', docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const rawData = snap.data();
      const sanitizedName = rawData.companyName ? sanitizeLegacyCompanyName(rawData.companyName) : '';
      const sanitizedTagline = sanitizeLegacyTagline(rawData.tagline, sanitizedName);
      const sanitizedLogo = sanitizeLegacyLogo(rawData.logo);
      const merged = {
        ...DEFAULT_SETTINGS,
        ...rawData,
        id: snap.id,
        companyId: activeCompanyId,
        companyName: sanitizedName,
        tagline: sanitizedTagline,
        logo: sanitizedLogo
      } as CompanySettings;
      saveCachedSettings(merged, activeCompanyId);
      return merged;
    }
    return cached;
  } catch (error) {
    return cached;
  }
}

export async function updateCompanySettings(data: Partial<CompanySettings>, companyId?: string): Promise<void> {
  const activeCompanyId = companyId || data.companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
  const docId = getDocId(activeCompanyId);
  const existing = getCachedSettings(activeCompanyId);
  const updated: CompanySettings = {
    ...existing,
    ...data,
    id: docId,
    companyId: activeCompanyId,
    updatedAt: new Date().toISOString()
  };

  saveCachedSettings(updated, activeCompanyId);

  try {
    const docRef = doc(db, 'settings', docId);
    await setDoc(docRef, cleanFirestoreData(updated), { merge: true });
  } catch (error) {
    console.warn('Firestore updateCompanySettings deferred:', error);
  }
}
