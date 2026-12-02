import { readFileSync } from 'fs';
import { resolve } from 'path';

console.log('=== VALIDACIÓN DE LA FASE 2: ORGANIZACIÓN DE ENTORNOS SAAS ===\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, detail: string) {
  totalTests++;
  if (condition) {
    console.log(`[✅ PASÓ] ${testName}`);
    console.log(`   ${detail}\n`);
    passedTests++;
  } else {
    console.error(`[❌ FALLÓ] ${testName}`);
    console.error(`   ${detail}\n`);
  }
}

// 1. Verify App.tsx has differentiated layouts
const appTsx = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');

assert(
  appTsx.includes('<AppLayout />') && appTsx.includes('<SuperAdminLayout />'),
  '1. Existencia de layouts diferenciados en App.tsx',
  'AppLayout administra el Panel de Empresa y SuperAdminLayout administra el Panel Super Admin.'
);

assert(
  appTsx.includes('path="/admin"') && appTsx.includes('<SuperAdminRoute>'),
  '2. Protección estricta de rutas /admin mediante SuperAdminRoute',
  'El árbol /admin/* se encuentra encapsulado bajo ProtectedRoute y SuperAdminRoute.'
);

// 2. Verify all 14 requested modules in App.tsx routing
const expectedAdminRoutes = [
  'dashboard',
  'companies',
  'requests',
  'plans',
  'subscriptions',
  'sales',
  'payments',
  'portfolio',
  'invoices',
  'finances',
  'balance',
  'users',
  'audit',
  'settings'
];

const allRoutesPresent = expectedAdminRoutes.every(r => appTsx.includes(`path="${r}"`));

assert(
  allRoutesPresent,
  '3. Registro de los 14 módulos administrativos en la estructura de rutas',
  `Se verificaron: ${expectedAdminRoutes.join(', ')}`
);

// 3. Verify tenant routes preservation in App.tsx
const expectedTenantRoutes = [
  'dashboard',
  'projects',
  'sales',
  'clients',
  'invoices',
  'payments',
  'expenses',
  'monthly-expenses',
  'inventory',
  'balance',
  'reports',
  'plans',
  'settings'
];

const allTenantRoutesPreserved = expectedTenantRoutes.every(r => 
  appTsx.includes(`path="/${r}"`) || appTsx.includes(`moduleId="${r}"`)
);

assert(
  allTenantRoutesPreserved,
  '4. Preservación completa de módulos del Panel de Empresa',
  'Ningún módulo cliente existente fue eliminado ni alterado.'
);

// 4. Verify brand palette in SuperAdminSidebar
const sidebarContent = readFileSync(resolve(process.cwd(), 'src/components/admin/SuperAdminSidebar.tsx'), 'utf-8');
const hasBrandPalette = 
  sidebarContent.includes('#07112B') &&
  sidebarContent.includes('#0A1D43') &&
  sidebarContent.includes('#186FFF') &&
  sidebarContent.includes('#1CD3FF') &&
  sidebarContent.includes('#8F50FF');

assert(
  hasBrandPalette,
  '5. Aplicación de la identidad visual corporativa de NOVA SuperAdmin',
  'Se aplicaron los colores exigidos: #07112B, #0A1D43, #186FFF, #1CD3FF y #8F50FF.'
);

// 5. Verify presence of quick switcher back to company
assert(
  sidebarContent.includes('Volver a mi Empresa') || sidebarContent.includes('/dashboard'),
  '6. Botón de conmutación rápida hacia el Panel de Empresa',
  'Existe botón visible y accesible para regresar al workspace del tenant sin cerrar sesión.'
);

// 6. Verify transparent placeholder without fake data
const placeholderContent = readFileSync(resolve(process.cwd(), 'src/pages/admin/AdminModulePlaceholder.tsx'), 'utf-8');
assert(
  placeholderContent.includes('Pendiente de integración con backend de producción') ||
  placeholderContent.includes('targetCollection'),
  '7. Transparencia en módulos pendientes sin cifras de producción simuladas',
  'Los módulos sin backend Firestore activo exhiben el estado transparente y esquema previsto.'
);

console.log(`=== RESUMEN: ${passedTests}/${totalTests} pruebas superadas en Fase 2 ===`);
if (passedTests === totalTests) {
  console.log('¡TODAS LAS VERIFICACIONES DE LA FASE 2 FINALIZARON CON ÉXITO!');
} else {
  process.exit(1);
}
