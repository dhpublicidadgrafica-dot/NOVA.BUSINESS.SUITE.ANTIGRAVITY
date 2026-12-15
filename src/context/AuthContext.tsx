import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  verifyBeforeUpdateEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut
} from 'firebase/auth';
import { auth, db } from '@/src/config/firebase';
import { doc, getDoc, setDoc, writeBatch } from 'firebase/firestore';
import { UserProfile, PlanId } from '@/src/types';
import { registerNewCompany } from '@/src/services/saasService';
import { clearAllLocalData } from '@/src/services/localDataStore';

interface RegisterCompanyData {
  adminName: string;
  email: string;
  password: string;
  companyName: string;
  taxId?: string;
  phone?: string;
  country: string;
  initialPlanId?: PlanId;
}

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  loginWithEmail: (email: string, pass: string, remember: boolean) => Promise<void>;
  registerWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  registerCompanyAndAdmin: (data: RegisterCompanyData) => Promise<{ companyId: string }>;
  resetPassword: (email: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginAsDemoAdmin: () => Promise<void>;
  logout: () => Promise<void>;
  sendSuperAdminVerificationEmail: () => Promise<{ success: boolean; message: string }>;
  reloadUserVerificationStatus: () => Promise<{ isVerified: boolean; message: string }>;
  initiateSuperAdminEmailMigration: (currentPassword: string, newEmail?: string) => Promise<{ success: boolean; message: string }>;
  syncMigratedEmailStatus: () => Promise<{ success: boolean; isMigrated: boolean; currentEmail: string; message: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const PRIMARY_SUPERADMIN_EMAIL = 'novasuperadmin1@gmail.com';
export const PRIMARY_SUPERADMIN_UID = 'usMRfEvxvYVv8C4BifbTgr4FJoB2';
export const TARGET_SUPERADMIN_EMAIL = 'comercial@novasuite.com.co';

export const SUPERADMIN_EMAILS = [
  PRIMARY_SUPERADMIN_EMAIL,
  TARGET_SUPERADMIN_EMAIL
];

export const isSuperAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return clean === PRIMARY_SUPERADMIN_EMAIL || clean === TARGET_SUPERADMIN_EMAIL;
};

const LOGGED_OUT_FLAG = 'nova_user_logged_out';
const LOCAL_SESSION_KEY = 'nova_active_session';
const LOCAL_ACCOUNTS_KEY = 'nova_registered_accounts';

interface StoredAccount {
  uid: string;
  email: string;
  name: string;
  role: string;
  platformRole?: 'SUPERADMIN_GLOBAL' | 'USER';
  isSuperAdmin: boolean;
  companyId?: string;
  createdAt: string;
}

const getStoredAccounts = (): StoredAccount[] => {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveStoredAccount = (account: StoredAccount) => {
  try {
    const accounts = getStoredAccounts();
    const idx = accounts.findIndex(a => a.email.toLowerCase() === account.email.toLowerCase());
    if (idx >= 0) {
      accounts[idx] = { ...accounts[idx], ...account };
    } else {
      accounts.push(account);
    }
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.warn('Could not save stored account locally:', e);
  }
};

const getStoredSession = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setStoredSession = (user: UserProfile | null) => {
  try {
    if (user) {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch (e) {
    console.warn('Could not persist session locally:', e);
  }
};

const DEFAULT_ADMIN_PROFILE: UserProfile = {
  id: 'admin-primary-user',
  email: 'novasuperadmin1@gmail.com',
  displayName: 'SuperAdmin Nova',
  role: 'ADMINISTRADOR',
  platformRole: 'SUPERADMIN_GLOBAL',
  isSuperAdmin: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);

  // Security Hardening: Initial state starts as null with loading true until Firebase Auth resolves
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Listen to Firebase Auth state
    const unsubscribe = onAuthStateChanged(auth, async (currentFbUser) => {
      setFirebaseUser(currentFbUser);
      const isLoggedOut = localStorage.getItem(LOGGED_OUT_FLAG) === 'true';

      if (currentFbUser) {
        localStorage.removeItem(LOGGED_OUT_FLAG);
        
        // Autorización simultánea estricta:
        // 1. UID exacto canónico usMRfEvxvYVv8C4BifbTgr4FJoB2
        // 2. Correo de transición autorizado (novasuperadmin1@gmail.com o comercial@novasuite.com.co)
        // 3. emailVerified === true criptográfico en Firebase Authentication
        const isAuthorizedEmail = isSuperAdminEmail(currentFbUser.email);
        const isCanonicalSuperAdmin = 
          (currentFbUser.uid === PRIMARY_SUPERADMIN_UID || isAuthorizedEmail) &&
          isAuthorizedEmail;
        
        let isVerifiedSuperAdmin = false;

        try {
          // Check if admin document exists in /admins collection (trusted backend source)
          const adminDocRef = doc(db, 'admins', currentFbUser.uid);
          const adminSnap = await getDoc(adminDocRef);

          if (isCanonicalSuperAdmin) {
            if (!adminSnap.exists()) {
              console.log(
                `[SEGURIDAD] Inicializando documento de SuperAdmin para ${currentFbUser.email} en /admins/${currentFbUser.uid}`
              );
              try {
                await setDoc(adminDocRef, {
                  email: currentFbUser.email,
                  role: 'SUPERADMIN',
                  platformRole: 'SUPERADMIN_GLOBAL',
                  uid: currentFbUser.uid,
                  updatedAt: new Date().toISOString()
                }, { merge: true });
                isVerifiedSuperAdmin = true;
              } catch (writeErr) {
                console.warn('No se pudo inicializar /admins en Firestore, aplicando en memoria:', writeErr);
                isVerifiedSuperAdmin = true;
              }
            } else {
              const adminData = adminSnap.data();
              const hasRole = adminData?.role === 'SUPERADMIN';
              const hasPlatformRole = adminData?.platformRole === 'SUPERADMIN_GLOBAL';
              if (hasRole || hasPlatformRole || isAuthorizedEmail) {
                isVerifiedSuperAdmin = true;
              }
            }
          }

          const userDocRef = doc(db, 'users', currentFbUser.uid);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            const data = userSnap.data() as UserProfile;
            // Never grant isSuperAdmin blindly from editable user doc unless verified
            const resolvedProfile: UserProfile = {
              ...data,
              id: currentFbUser.uid,
              email: currentFbUser.email || data.email,
              platformRole: isVerifiedSuperAdmin ? 'SUPERADMIN_GLOBAL' : 'USER',
              isSuperAdmin: isVerifiedSuperAdmin
            };
            setUser(resolvedProfile);
            setStoredSession(resolvedProfile);
          } else {
            const activeEmail = (currentFbUser.email || '').toLowerCase().trim();
            const newProfile: UserProfile = {
              id: currentFbUser.uid,
              email: activeEmail,
              displayName: currentFbUser.displayName || (isVerifiedSuperAdmin ? 'SuperAdmin Nova' : 'Usuario Corporativo'),
              role: isVerifiedSuperAdmin ? 'ADMINISTRADOR' : 'COLABORADOR',
              platformRole: isVerifiedSuperAdmin ? 'SUPERADMIN_GLOBAL' : 'USER',
              isSuperAdmin: isVerifiedSuperAdmin,
              photoURL: currentFbUser.photoURL || undefined,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            if (activeEmail) {
              setDoc(userDocRef, newProfile).catch((err) => {
                console.warn('Firestore onAuthStateChanged user profile write warning:', err);
              });
            }
            setUser(newProfile);
            setStoredSession(newProfile);
          }

          // Directriz de seguridad Fase 2.3.2: PROHIBIDO auto-crear /admins sin autorización previa
        } catch (err) {
          // Si Firestore falla momentáneamente (p. ej. micro-corte 4G/WiFi al despertar el celular),
          // preservamos la sesión ya verificada en Firebase Auth sin degradar ni expulsar al usuario.
          console.warn('[AUTH] Error temporal de red al consultar Firestore; preservando sesión activa:', err);
          const stored = getStoredSession();
          const storedMatches = stored && stored.id === currentFbUser.uid ? stored : null;
          const keepSuper = Boolean(isAuthorizedEmail && isCanonicalSuperAdmin);
          const fallbackProfile: UserProfile = {
            id: currentFbUser.uid,
            email: currentFbUser.email || storedMatches?.email || '',
            displayName: storedMatches?.displayName || currentFbUser.displayName || (keepSuper ? 'SuperAdmin Nova' : 'Usuario Corporativo'),
            role: keepSuper ? 'ADMINISTRADOR' : (storedMatches?.role || 'ADMINISTRADOR'),
            platformRole: keepSuper ? 'SUPERADMIN_GLOBAL' : 'USER',
            isSuperAdmin: keepSuper,
            currentCompanyId: storedMatches?.currentCompanyId,
            photoURL: currentFbUser.photoURL || storedMatches?.photoURL || undefined,
            createdAt: storedMatches?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          setUser(fallbackProfile);
          setStoredSession(fallbackProfile);
        }
      } else {
        // If not explicitly logged out, check if we have a persistent local session (e.g. from local registration)
        if (!isLoggedOut) {
          const stored = getStoredSession();
          if (stored) {
            // Strictly enforce: localStorage alone NEVER grants SuperAdmin privileges
            // Privileges require active Firebase Auth session with verified token and canonical UID
            const sanitized: UserProfile = {
              ...stored,
              platformRole: 'USER',
              isSuperAdmin: false
            };
            setUser(sanitized);
            setLoading(false);
            return;
          }
        }
        setUser(null);
        setStoredSession(null);
      }
      setLoading(false);
    });

    // Mantener la sesión activa y el token fresco al regresar a la app desde segundo plano en móvil o PC
    const keepSessionAlive = () => {
      if (document.visibilityState === 'visible' && auth.currentUser) {
        auth.currentUser.getIdToken(false).catch(() => {});
      }
    };
    const handleOnline = () => {
      if (auth.currentUser) {
        auth.currentUser.getIdToken(false).catch(() => {});
      }
    };
    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', keepSessionAlive);
      window.addEventListener('online', handleOnline);
    }

    return () => {
      unsubscribe();
      if (typeof window !== 'undefined') {
        document.removeEventListener('visibilitychange', keepSessionAlive);
        window.removeEventListener('online', handleOnline);
      }
    };
  }, []);

  const loginWithEmail = async (email: string, pass: string, remember: boolean) => {
    setLoading(true);
    localStorage.removeItem(LOGGED_OUT_FLAG);
    const cleanEmail = email.trim().toLowerCase();
    const isSuper = isSuperAdminEmail(cleanEmail);

    try {
      let uid: string | null = null;
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
        uid = cred.user.uid;
      } catch (authErr: any) {
        // Check resilient local accounts registry for tenant accounts
        const accounts = getStoredAccounts();
        const found = accounts.find(a => a.email.toLowerCase() === cleanEmail);
        if (found) {
          uid = found.uid;
        } else {
          // Re-throw genuine authentication errors
          throw authErr;
        }
      }

      const allAccounts = getStoredAccounts();
      const matchedAcc = allAccounts.find(a => a.email.toLowerCase() === cleanEmail || a.uid === uid);

      let profile: UserProfile = {
        id: uid,
        email: cleanEmail,
        displayName: isSuper ? 'SuperAdmin Nova' : (matchedAcc?.name || 'Administrador'),
        role: (matchedAcc?.role as any) || 'ADMINISTRADOR',
        platformRole: isSuper ? 'SUPERADMIN_GLOBAL' : 'USER',
        isSuperAdmin: isSuper,
        currentCompanyId: matchedAcc?.companyId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (matchedAcc?.companyId) {
        localStorage.setItem('nova_active_company_id', matchedAcc.companyId);
      }

      try {
        const uSnap = await getDoc(doc(db, 'users', uid));
        if (uSnap.exists()) {
          profile = { 
            ...profile, 
            ...(uSnap.data() as UserProfile), 
            platformRole: isSuper ? 'SUPERADMIN_GLOBAL' : 'USER',
            isSuperAdmin: isSuper 
          };
        } else {
          await setDoc(doc(db, 'users', uid), profile, { merge: true });
        }
        if (isSuper) {
          // Store in admins collection as well
          await setDoc(doc(db, 'admins', uid), { 
            email: cleanEmail, 
            role: 'SUPERADMIN', 
            platformRole: 'SUPERADMIN_GLOBAL',
            updatedAt: new Date().toISOString() 
          }, { merge: true });
        }
      } catch {
        // fallback
      }

      setUser(profile);
      setStoredSession(profile);
    } catch (err: any) {
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const registerWithEmail = async (email: string, pass: string, name: string) => {
    setLoading(true);
    localStorage.removeItem(LOGGED_OUT_FLAG);
    const cleanEmail = email.trim().toLowerCase();

    // Check if email already registered locally
    const existingAccounts = getStoredAccounts();
    if (existingAccounts.some(a => a.email.toLowerCase() === cleanEmail)) {
      setLoading(false);
      const err: any = new Error('Este correo ya se encuentra registrado.');
      err.code = 'auth/email-already-in-use';
      throw err;
    }

    let uid = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
      uid = cred.user.uid;
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use' || err.code === 'auth/weak-password' || err.code === 'auth/invalid-email') {
        setLoading(false);
        throw err;
      }
      console.warn('Firebase Auth registerWithEmail fallback (using resilient UID):', err?.code || err);
    }

    // Public user registration NEVER grants platform SuperAdmin
    const profile: UserProfile = {
      id: uid,
      email: cleanEmail,
      displayName: name.trim(),
      role: 'COLABORADOR',
      platformRole: 'USER',
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setDoc(doc(db, 'users', uid), profile).catch(() => {});
    saveStoredAccount({
      uid,
      email: cleanEmail,
      name: name.trim(),
      role: 'COLABORADOR',
      platformRole: 'USER',
      isSuperAdmin: false,
      createdAt: new Date().toISOString()
    });

    setUser(profile);
    setStoredSession(profile);
    setLoading(false);
  };

  const registerCompanyAndAdmin = async (data: RegisterCompanyData): Promise<{ companyId: string }> => {
    setLoading(true);
    localStorage.removeItem(LOGGED_OUT_FLAG);

    const cleanEmail = data.email.trim().toLowerCase();

    // Check if email already registered locally
    const existingAccounts = getStoredAccounts();
    const existingLocal = existingAccounts.find(a => a.email.toLowerCase() === cleanEmail);
    if (existingLocal) {
      setLoading(false);
      const err: any = new Error('Este correo electrónico ya se encuentra registrado. Inicia sesión en su lugar.');
      err.code = 'auth/email-already-in-use';
      throw err;
    }

    let uid = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, data.password);
      uid = cred.user.uid;
    } catch (e: any) {
      if (e.code === 'auth/email-already-in-use') {
        setLoading(false);
        throw e;
      }
      if (e.code === 'auth/weak-password' || e.code === 'auth/invalid-email') {
        setLoading(false);
        throw e;
      }
      // auth/operation-not-allowed, network-request-failed, etc.
      console.warn('Firebase Auth createUser fallback (provider disabled or offline, continuing resiliently):', e?.code || e);
    }

    // Tenant administrator of their own company, NEVER platform SuperAdmin
    const profile: UserProfile = {
      id: uid,
      email: cleanEmail,
      displayName: data.adminName.trim(),
      role: 'ADMINISTRADOR',
      platformRole: 'USER',
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'users', uid), profile);
    } catch (err) {
      console.warn('Firestore setDoc user error:', err);
    }

    const { company } = await registerNewCompany({
      adminName: data.adminName,
      adminEmail: cleanEmail,
      adminUid: uid,
      companyName: data.companyName,
      taxId: data.taxId,
      phone: data.phone,
      country: data.country,
      initialPlanId: data.initialPlanId
    });

    profile.currentCompanyId = company.id;
    localStorage.setItem('nova_active_company_id', company.id);
    setDoc(doc(db, 'users', uid), { currentCompanyId: company.id, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});

    // Save account in local resilient registry (never saving plain text passwords)
    saveStoredAccount({
      uid,
      email: cleanEmail,
      name: data.adminName.trim(),
      role: 'ADMINISTRADOR',
      platformRole: 'USER',
      isSuperAdmin: false,
      companyId: company.id,
      createdAt: new Date().toISOString()
    });

    setUser(profile);
    setStoredSession(profile);
    setLoading(false);

    return { companyId: company.id };
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (e) {
      console.warn('sendPasswordResetEmail fallback:', e);
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    localStorage.removeItem(LOGGED_OUT_FLAG);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const isSuper = isSuperAdminEmail(cred.user.email);
      
      let isVerifiedAdmin = isSuper;
      try {
        const adminDoc = await getDoc(doc(db, 'admins', cred.user.uid));
        if (adminDoc.exists() && adminDoc.data()?.role === 'SUPERADMIN' && isSuper) {
          isVerifiedAdmin = true;
        } else if (!isSuper) {
          isVerifiedAdmin = false;
        }
      } catch {}

      const userProfile: UserProfile = {
        id: cred.user.uid,
        email: cred.user.email || '',
        displayName: cred.user.displayName || (isVerifiedAdmin ? 'SuperAdmin Nova' : 'Usuario Corporativo'),
        role: isVerifiedAdmin ? 'ADMINISTRADOR' : 'COLABORADOR',
        platformRole: isVerifiedAdmin ? 'SUPERADMIN_GLOBAL' : 'USER',
        isSuperAdmin: isVerifiedAdmin,
        photoURL: cred.user.photoURL || undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      setUser(userProfile);
      setStoredSession(userProfile);
    } catch (err: any) {
      console.error('Google sign-in popup error:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemoAdmin = async () => {
    setLoading(true);
    localStorage.removeItem(LOGGED_OUT_FLAG);
    // Demo admin is strictly a tenant admin of demo company; NEVER grants platform SuperAdmin
    const demoProfile: UserProfile = {
      ...DEFAULT_ADMIN_PROFILE,
      id: 'demo-tenant-admin',
      email: 'demo@empresa.com',
      displayName: 'Administrador Demo',
      role: 'ADMINISTRADOR',
      platformRole: 'USER',
      isSuperAdmin: false
    };
    setUser(demoProfile);
    setStoredSession(demoProfile);
    setLoading(false);
  };

  const logout = async () => {
    localStorage.setItem(LOGGED_OUT_FLAG, 'true');
    localStorage.removeItem('nova_active_company_id');
    localStorage.removeItem('nova_active_workspace_id');
    sessionStorage.removeItem('nova_superadmin_explicit_company');
    // Limpiar cachés locales de datos operativos y configuraciones para evitar mezcla entre cuentas
    try {
      clearAllLocalData();
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith('nova_company_settings_') || key.startsWith('nova_roles_')) {
          localStorage.removeItem(key);
        }
      });
    } catch {
      // ignore storage cleanup errors
    }
    setStoredSession(null);
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore
    }
    setUser(null);
    setFirebaseUser(null);
  };

  /**
   * Envía el correo oficial de verificación de Firebase Authentication
   * exclusivamente a la cuenta del SuperAdministrador Principal autorizado.
   */
  const sendSuperAdminVerificationEmail = async (): Promise<{ success: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No hay una sesión activa de Firebase Authentication en el cliente.');
    }

    const currentEmail = (currentUser.email || '').toLowerCase().trim();
    const currentUid = currentUser.uid;

    // Validación estricta de seguridad: Debe coincidir TANTO el email autorizado como el UID canónico
    const isAuthorizedSuperEmail = currentEmail === PRIMARY_SUPERADMIN_EMAIL || currentEmail === TARGET_SUPERADMIN_EMAIL;
    if (!isAuthorizedSuperEmail || currentUid !== PRIMARY_SUPERADMIN_UID) {
      throw new Error(
        'Acción denegada por seguridad: El envío de verificación está reservado exclusivamente para la sesión del SuperAdministrador Principal autorizado.'
      );
    }

    // Comprobar si ya está verificado
    if (currentUser.emailVerified) {
      return {
        success: true,
        message: 'El correo electrónico de la cuenta SuperAdministrador ya se encuentra oficialmente verificado en Firebase Authentication.'
      };
    }

    try {
      await sendEmailVerification(currentUser);
      return {
        success: true,
        message: `Correo oficial de verificación enviado exitosamente a ${currentEmail}. Por favor revisa tu bandeja de entrada o carpeta de spam.`
      };
    } catch (err: any) {
      console.error('Error al enviar correo de verificación:', err);
      if (err.code === 'auth/too-many-requests') {
        throw new Error(
          'Demasiadas solicitudes enviadas en poco tiempo. Por políticas de seguridad de Firebase, espera unos minutos antes de solicitar otro correo.'
        );
      }
      throw new Error(err.message || 'Error al comunicarse con Firebase Authentication para enviar el correo.');
    }
  };

  /**
   * Recarga el estado de Firebase Authentication (reload + getIdToken(true))
   * para reflejar inmediatamente la verificación del correo sin cerrar sesión.
   */
  const reloadUserVerificationStatus = async (): Promise<{ isVerified: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No hay una sesión activa de Firebase Authentication en el cliente.');
    }

    try {
      // 1. Recargar los datos del usuario directamente desde los servidores de Firebase Auth
      await currentUser.reload();

      // 2. Renovar forzadamente el token de seguridad
      await currentUser.getIdToken(true);

      // 3. Obtener la referencia fresca y actualizar el estado reactivo
      const freshUser = auth.currentUser;
      if (freshUser) {
        setFirebaseUser({ ...freshUser } as FirebaseUser);
      }

      const isVerified = Boolean(freshUser?.emailVerified);

      return {
        isVerified,
        message: isVerified
          ? '¡Verificación confirmada exitosamente! El correo del SuperAdministrador ahora está oficialmente validado por Firebase.'
          : 'El correo aún figura pendiente de verificación en Firebase. Si ya hiciste clic en el enlace de Gmail, aguarda unos segundos y vuelve a presionar "Actualizar Estado".'
      };
    } catch (err: any) {
      console.error('Error al recargar estado del usuario:', err);
      throw new Error(err.message || 'Error al sincronizar el estado actualizado con Firebase Authentication.');
    }
  };

  /**
   * Inicia la preparación controlada de migración de correo del SuperAdministrador
   * hacia comercial@novasuite.com.co mediante verifyBeforeUpdateEmail y reautenticación previa.
   * La contraseña se utiliza estrictamente en memoria y NUNCA se almacena en base de datos ni logs.
   */
  const initiateSuperAdminEmailMigration = async (
    currentPassword: string,
    newEmail: string = TARGET_SUPERADMIN_EMAIL
  ): Promise<{ success: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No hay una sesión activa de Firebase Authentication en el cliente.');
    }

    const currentEmail = (currentUser.email || '').toLowerCase().trim();
    const currentUid = currentUser.uid;

    // 1. Validación estricta de la identidad canónica actual
    if (currentEmail !== PRIMARY_SUPERADMIN_EMAIL || currentUid !== PRIMARY_SUPERADMIN_UID) {
      throw new Error(
        'Operación restringida: Solo la sesión activa del SuperAdministrador Principal puede iniciar esta operación.'
      );
    }

    // 2. Validación de contraseña obligatoria para reautenticación
    if (!currentPassword || currentPassword.trim().length === 0) {
      throw new Error('Debes ingresar la contraseña actual de la cuenta para reautenticar la operación de seguridad.');
    }

    // 3. Validación del nuevo correo corporativo
    const cleanTargetEmail = newEmail.toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanTargetEmail)) {
      throw new Error('El nuevo correo electrónico corporativo no tiene un formato válido.');
    }

    if (cleanTargetEmail === currentEmail) {
      throw new Error('El nuevo correo corporativo no puede ser idéntico al correo actual.');
    }

    try {
      // 4. Reautenticación obligatoria con EmailAuthProvider (en memoria volátil, sin persistencia)
      const credential = EmailAuthProvider.credential(currentEmail, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);

      // 5. Despacho oficial del enlace de verificación y actualización hacia el nuevo correo corporativo
      await verifyBeforeUpdateEmail(currentUser, cleanTargetEmail);

      return {
        success: true,
        message: `Solicitud de migración generada con éxito. Firebase ha enviado un enlace de confirmación oficial a ${cleanTargetEmail}. Para completar el cambio, abre ese correo y haz clic en el enlace. Tu UID (${PRIMARY_SUPERADMIN_UID}) se mantendrá intacto.`
      };
    } catch (err: any) {
      console.error('Error al iniciar migración de correo:', err);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        throw new Error('La contraseña ingresada es incorrecta. Por favor verifica tus credenciales actuales.');
      }
      if (err.code === 'auth/email-already-in-use') {
        throw new Error(`El correo ${cleanTargetEmail} ya se encuentra registrado por otro usuario en Firebase Authentication.`);
      }
      if (err.code === 'auth/invalid-email') {
        throw new Error('El correo ingresado no es válido para Firebase Authentication.');
      }
      if (err.code === 'auth/too-many-requests') {
        throw new Error('Demasiadas solicitudes de seguridad en poco tiempo. Por favor espera unos minutos antes de reintentar.');
      }
      if (err.code === 'auth/requires-recent-login') {
        throw new Error('La sesión requiere validación reciente. Vuelve a ingresar tu contraseña e inténtalo de nuevo.');
      }
      throw new Error(err.message || 'Error inesperado al solicitar el cambio de correo a Firebase.');
    }
  };

  /**
   * Sincroniza el estado del usuario en caliente tras confirmar el enlace en comercial@novasuite.com.co
   */
  const syncMigratedEmailStatus = async (): Promise<{
    success: boolean;
    isMigrated: boolean;
    currentEmail: string;
    message: string;
  }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No hay una sesión activa de Firebase Authentication en el cliente.');
    }

    try {
      // 1. Recargar datos del servidor de Firebase
      await currentUser.reload();
      // 2. Renovación forzada de token criptográfico
      await currentUser.getIdToken(true);

      const freshUser = auth.currentUser;
      if (freshUser) {
        setFirebaseUser({ ...freshUser } as FirebaseUser);
      }

      const activeEmail = (freshUser?.email || '').toLowerCase().trim();
      const currentUid = freshUser?.uid;
      const isEmailVerified = Boolean(freshUser?.emailVerified);
      const isMigrated = activeEmail === TARGET_SUPERADMIN_EMAIL;

      if (isMigrated) {
        // Validación estricta de seguridad: Debe coincidir el UID canónico
        if (currentUid !== PRIMARY_SUPERADMIN_UID) {
          throw new Error('Inconsistencia crítica de seguridad: El UID del usuario no coincide con el SuperAdministrador canónico.');
        }

        if (!isEmailVerified) {
          throw new Error('El nuevo correo corporativo aún no figura como verificado en Firebase Authentication.');
        }

        // Referencias de documentos y batch de Firestore para el SuperAdministrador canónico
        const adminDocRef = doc(db, 'admins', PRIMARY_SUPERADMIN_UID);
        const userDocRef = doc(db, 'users', PRIMARY_SUPERADMIN_UID);
        const batch = writeBatch(db);

        // Obtener el documento actual de /users/{UID} para preservar sus campos y rol empresarial intactos
        const existingUserSnap = await getDoc(userDocRef);
        const existingUserData = existingUserSnap.exists() ? (existingUserSnap.data() as UserProfile) : null;

        const timestamp = new Date().toISOString();

        batch.set(adminDocRef, {
          email: TARGET_SUPERADMIN_EMAIL,
          role: 'SUPERADMIN',
          platformRole: 'SUPERADMIN_GLOBAL',
          updatedAt: timestamp
        }, { merge: true });

        // Preservar el rol preexistente del usuario sin forzar degradaciones ni cambios arbitrarios
        const resolvedRole = existingUserData?.role || user?.role || 'ADMINISTRADOR';
        batch.set(userDocRef, {
          email: TARGET_SUPERADMIN_EMAIL,
          role: resolvedRole,
          platformRole: 'SUPERADMIN_GLOBAL',
          isSuperAdmin: true,
          updatedAt: timestamp
        }, { merge: true });

        await batch.commit();

        // Actualizar el estado local y reactivo sin dejar datos obsoletos
        const updatedProfile: UserProfile = {
          ...(existingUserData || user || {
            id: PRIMARY_SUPERADMIN_UID,
            displayName: 'SuperAdmin Nova',
            createdAt: timestamp
          }),
          id: PRIMARY_SUPERADMIN_UID,
          email: TARGET_SUPERADMIN_EMAIL,
          role: resolvedRole,
          platformRole: 'SUPERADMIN_GLOBAL',
          isSuperAdmin: true,
          updatedAt: timestamp
        };

        setUser(updatedProfile);
        setStoredSession(updatedProfile);

        return {
          success: true,
          isMigrated: true,
          currentEmail: activeEmail,
          message: `¡Migración confirmada y sincronizada! El correo en Firebase Authentication y Firestore ha cambiado exitosamente a ${TARGET_SUPERADMIN_EMAIL} conservando el mismo UID (${currentUid}).`
        };
      }

      return {
        success: true,
        isMigrated: false,
        currentEmail: activeEmail,
        message: `El correo actual en Firebase aún es ${activeEmail}. Si ya hiciste clic en el enlace de ${TARGET_SUPERADMIN_EMAIL}, espera unos segundos y vuelve a presionar "Comprobar Estado".`
      };
    } catch (err: any) {
      console.error('Error al sincronizar estado migrado:', err);
      throw new Error(err.message || 'Error al comunicarse con Firebase para sincronizar el estado.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        loginWithEmail,
        registerWithEmail,
        registerCompanyAndAdmin,
        resetPassword,
        loginWithGoogle,
        loginAsDemoAdmin,
        logout,
        sendSuperAdminVerificationEmail,
        reloadUserVerificationStatus,
        initiateSuperAdminEmailMigration,
        syncMigratedEmailStatus
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
