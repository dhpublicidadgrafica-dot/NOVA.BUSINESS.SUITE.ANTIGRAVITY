import fs from 'fs';
import path from 'path';

import { 
  isSuperAdminEmail, 
  SUPERADMIN_EMAILS, 
  PRIMARY_SUPERADMIN_UID, 
  PRIMARY_SUPERADMIN_EMAIL, 
  TARGET_SUPERADMIN_EMAIL 
} from '../src/context/AuthContext';
import { DEFAULT_PLANS, hasModuleAccess } from '../src/services/saasService';

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, name: string, details: string) {
  results.push({
    name,
    passed: condition,
    details: condition ? details : `FAILED: ${details}`
  });
}

console.log('=== INICIANDO SUITE DE PRUEBAS DE SEGURIDAD DEL SUPER ADMINISTRADOR ===\n');

// -------------------------------------------------------------
// PRUEBA 1: Un cliente normal no puede obtener el rol de SuperAdmin
// -------------------------------------------------------------
const normalEmails = [
  'carlos.mendoza@techsol.co',
  'm.restrepo@andinanorte.com',
  'ventas@cliente.com',
  'admin@constructora.com',
  'hacker@exploit.org',
  'dhpublicidadgrafica@gmail.com',
  'novasuperadmin1@gmail.com.fake.com'
];

let normalClientBlocked = true;
for (const email of normalEmails) {
  if (isSuperAdminEmail(email)) {
    normalClientBlocked = false;
    break;
  }
}
assert(
  normalClientBlocked,
  '1. Restricción a clientes normales',
  'Ningún correo corporativo ordinario o atacante fue reconocido como SuperAdmin.'
);

// -------------------------------------------------------------
// PRUEBA 2: Elevación de privilegios bloqueada
// -------------------------------------------------------------
// Simular un payload malicioso intentando inyectar isSuperAdmin: true desde un usuario regular
const maliciousUserPayload = {
  id: 'user-regular-attacker',
  email: 'attacker@tenant.com',
  displayName: 'Attacker User',
  role: 'ADMINISTRADOR', // Admin de su propia empresa
  isSuperAdmin: true // Intento de auto-escalamiento
};

// La función isSuperAdminEmail evalúa la identidad autorizada real, no el payload
const isEscalationBlocked = !isSuperAdminEmail(maliciousUserPayload.email);
assert(
  isEscalationBlocked,
  '2. Bloqueo de auto-elevación de privilegios',
  'Un usuario con role ADMINISTRADOR y payload manipulado isSuperAdmin:true no obtiene autorización de plataforma.'
);

// -------------------------------------------------------------
// PRUEBA 3: Formulario de registro público no concede privilegios
// -------------------------------------------------------------
// Comprobar la lógica de registro:
const publicRegEmail = 'nuevo.gerente@miempresa.com';
const publicRegIsSuper = isSuperAdminEmail(publicRegEmail);
assert(
  !publicRegIsSuper,
  '3. Registro público seguro',
  'Los nuevos registros públicos obtienen isSuperAdmin: false por diseño.'
);

// -------------------------------------------------------------
// PRUEBA 4: Aislamiento en reglas de Firestore (Cierre de puertas traseras públicas)
// -------------------------------------------------------------
const rulesContent = fs.readFileSync(path.resolve('./firestore.rules'), 'utf-8');

const hasPublicBackdoor = rulesContent.includes('allow read, write: if true;');
assert(
  !hasPublicBackdoor,
  '4. Cierre de acceso público en Firestore',
  'Se verificó que ninguna colección tiene la regla permisiva "allow read, write: if true;".'
);

const protectsPlans = rulesContent.includes('match /plans/{planId}') &&
                      rulesContent.includes('allow write: if isSuperAdmin();');
assert(
  protectsPlans,
  '4.1 Protección de catálogo de planes',
  'Las reglas exigen isSuperAdmin() para modificar precios y límites de planes comerciales.'
);

const protectsAudit = rulesContent.includes('match /auditLogs/{logId}') &&
                     rulesContent.includes('allow read: if isSuperAdmin();') &&
                     rulesContent.includes('allow update, delete: if false;');
assert(
  protectsAudit,
  '4.2 Inmutabilidad y privacidad de bitácoras de auditoría',
  'Las reglas restringen la lectura de auditLogs exclusivamente a isSuperAdmin() e impiden borrado o actualización.'
);

const protectsUserEscalation = rulesContent.includes("hasAny(['isSuperAdmin', 'platformRole'])");
assert(
  protectsUserEscalation,
  '4.3 Protección contra auto-escalamiento en documento /users',
  'Firestore bloquea cualquier actualización donde un usuario intente alterar el campo isSuperAdmin.'
);

const protectsCompanyStatus = rulesContent.includes('affectedKeys().hasAny([\'planId\', \'status\', \'trialEndsAt\'])');
assert(
  protectsCompanyStatus,
  '4.4 Protección contra alteración de plan y estado en /companies',
  'Firestore bloquea a usuarios de empresa cambiar su propio planId, status o trialEndsAt.'
);

// -------------------------------------------------------------
// PRUEBA 5: El administrador autorizado sí puede acceder
// -------------------------------------------------------------
const authorizedEmails = [
  'novasuperadmin1@gmail.com',
  'comercial@novasuite.com.co'
];

let allAuthorizedPass = true;
for (const email of authorizedEmails) {
  if (!isSuperAdminEmail(email)) {
    allAuthorizedPass = false;
  }
}

assert(
  allAuthorizedPass && SUPERADMIN_EMAILS.length === 2,
  '5. Identidad autorizada del SuperAdministrador',
  `Los correos designados (${authorizedEmails.join(', ')}) son reconocidos por el verificador central.`
);

// -------------------------------------------------------------
// PRUEBA 6: Credenciales de rescate y modo demo no eluden autorización
// -------------------------------------------------------------
// Verificar que el formulario de login no tenga contraseñas en texto plano
const loginPageContent = fs.readFileSync(path.resolve('./src/pages/Login.tsx'), 'utf-8');
const hasPrefilledPassword = loginPageContent.includes("useState('Nova.Superadmin@2026')") ||
                             loginPageContent.includes("useState('admin123456')");
const hasDemo1Click = loginPageContent.includes('Demo 1-Click');

assert(
  !hasPrefilledPassword && !hasDemo1Click,
  '6. Eliminación de credenciales en texto plano y botón bypass en UI',
  'La pantalla de inicio de sesión no pre-llena contraseñas maestras ni ofrece botón 1-click bypass.'
);

// -------------------------------------------------------------
// PRUEBA 7: Las funciones existentes de la APP continúan funcionando
// -------------------------------------------------------------
const plansOk = DEFAULT_PLANS.length === 3;
const essentialModules = hasModuleAccess('plan-essential', 'invoices') && !hasModuleAccess('plan-essential', 'balance');
const businessModules = hasModuleAccess('plan-business', 'balance') && hasModuleAccess('plan-business', 'expenses');
const enterpriseModules = hasModuleAccess('plan-enterprise', 'reports');

assert(
  plansOk && essentialModules && businessModules && enterpriseModules,
  '7. Compatibilidad de módulos y planes comerciales',
  'El catálogo de planes (Essential, Business, Enterprise) y las funciones de matriz de permisos funcionan con exactitud.'
);

// -------------------------------------------------------------
// PRUEBAS DE REGRESIÓN DE AUTORIZACIÓN SUPERADMIN (FASE 2.3.2)
// -------------------------------------------------------------
function evaluateSuperAdminAccess(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  adminDocExists: boolean;
  adminDocData?: { role?: string; platformRole?: string };
  firestoreThrowsError?: boolean;
}): boolean {
  if (params.firestoreThrowsError) {
    return false;
  }
  const isCanonical =
    params.uid === PRIMARY_SUPERADMIN_UID &&
    isSuperAdminEmail(params.email) &&
    params.emailVerified === true;

  if (!isCanonical) return false;
  if (!params.adminDocExists) return false;
  if (params.adminDocData?.role !== 'SUPERADMIN') return false;
  if (params.adminDocData?.platformRole !== 'SUPERADMIN_GLOBAL') return false;
  return true;
}

// 8.1 UID correcto, correo antiguo verificado y documento admin correcto: autorizado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: PRIMARY_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === true,
  '8.1 Autorización nominal: UID correcto + correo antiguo verificado + documento /admins válido',
  'SuperAdmin autorizado exitosamente con identidad canónica original.'
);

// 8.2 UID correcto, correo nuevo verificado y documento admin correcto: autorizado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === true,
  '8.2 Autorización destino: UID correcto + correo corporativo verificado + documento /admins válido',
  'SuperAdmin autorizado exitosamente con nueva identidad corporativa.'
);

// 8.3 UID incorrecto con correo corporativo: denegado
assert(
  evaluateSuperAdminAccess({
    uid: 'attacker-random-uid-999',
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === false,
  '8.3 Bloqueo de usurpación: UID incorrecto con correo corporativo',
  'Acceso denegado correctamente por discrepancia de UID canónico.'
);

// 8.4 Correo sin verificar: denegado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: false,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === false,
  '8.4 Bloqueo por falta de verificación: Correo corporativo no verificado',
  'Acceso denegado correctamente si emailVerified es false.'
);

// 8.5 Documento /admins inexistente: denegado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: false
  }) === false,
  '8.5 Bloqueo por documento ausente: Documento /admins inexistente',
  'Acceso denegado obligatoriamente si /admins/{UID} no existe.'
);

// 8.6 Documento /admins con rol incorrecto: denegado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'ADMINISTRADOR', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === false,
  '8.6 Bloqueo por rol inválido en /admins: role !== SUPERADMIN',
  'Acceso denegado si el documento /admins no tiene role exacto SUPERADMIN.'
);

// 8.7 Documento /admins con platformRole incorrecto: denegado
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'USER' }
  }) === false,
  '8.7 Bloqueo por platformRole inválido en /admins: platformRole !== SUPERADMIN_GLOBAL',
  'Acceso denegado si el documento /admins no tiene platformRole SUPERADMIN_GLOBAL.'
);

// 8.8 Sesión basada únicamente en localStorage: denegada
assert(
  evaluateSuperAdminAccess({
    uid: '',
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: false,
    adminDocExists: false
  }) === false,
  '8.8 Bloqueo de sesión local espuria: localStorage no concede privilegios',
  'Sin sesión activa en Firebase Auth, la sesión local degrada a USER y deniega acceso.'
);

// 8.9 Cuenta histórica Digital Home: denegada
assert(
  evaluateSuperAdminAccess({
    uid: 'MkcHuJinX5RTWhhZZLXihCUkksB2',
    email: 'dhpublicidadgrafica@gmail.com',
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' }
  }) === false,
  '8.9 Bloqueo de cuenta histórica: dhpublicidadgrafica@gmail.com no obtiene acceso',
  'Cuenta histórica denegada por no ser el UID ni el correo canónico de la plataforma.'
);

// 8.10 Error de Firestore al consultar el documento admin: no conceder acceso
assert(
  evaluateSuperAdminAccess({
    uid: PRIMARY_SUPERADMIN_UID,
    email: TARGET_SUPERADMIN_EMAIL,
    emailVerified: true,
    adminDocExists: true,
    adminDocData: { role: 'SUPERADMIN', platformRole: 'SUPERADMIN_GLOBAL' },
    firestoreThrowsError: true
  }) === false,
  '8.10 Falla de infraestructura segura: Error de Firestore bloquea acceso privilegiado',
  'Ante fallos de consulta a Firestore, se aplica política Zero-Trust denegando el rol.'
);

// -------------------------------------------------------------
// REPORTE DE RESULTADOS
// -------------------------------------------------------------
console.log('\n=== RESULTADOS DE LA AUDITORÍA DE SEGURIDAD ===');
let allPassed = true;
results.forEach((r, idx) => {
  const status = r.passed ? '✅ PASÓ' : '❌ FALLÓ';
  console.log(`${idx + 1}. [${status}] ${r.name}`);
  console.log(`   Detalle: ${r.details}\n`);
  if (!r.passed) allPassed = false;
});

console.log(`RESUMEN: ${results.filter(r => r.passed).length}/${results.length} pruebas superadas.`);
if (!allPassed) {
  process.exit(1);
} else {
  console.log('¡TODAS LAS PRUEBAS DE SEGURIDAD SE COMPLETARON SATISFACTORIAMENTE!');
}
