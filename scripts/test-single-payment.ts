import { deduplicatePayments } from '../src/utils/paymentUtils';
import { Payment } from '../src/types';

const runSinglePaymentTests = () => {
  console.log('=== INICIANDO PRUEBAS DE REGISTRO ÚNICO Y NO DUPLICACIÓN DE ABONOS ===');
  let passed = 0;
  let total = 0;

  const assert = (condition: boolean, title: string, detail: string) => {
    total++;
    if (condition) {
      console.log(`[✅ PASÓ] ${title}`);
      console.log(`   ${detail}`);
      passed++;
    } else {
      console.error(`[❌ FALLÓ] ${title}`);
      console.error(`   ${detail}`);
    }
  };

  // Test 1: Deduplication of initial abonos with different generated IDs
  const duplicatedInitialPayments: Payment[] = [
    {
      id: 'pay-1740000000001',
      companyId: 'comp-test-123',
      projectId: 'proj-999',
      projectName: 'Proyecto Aviso LED',
      invoiceId: 'inv-888',
      invoiceNumber: 'FAC-1234',
      clientId: 'cli-555',
      clientName: 'Cliente Ejemplo',
      date: '2026-10-26',
      amount: 500000,
      method: 'Transferencia',
      reference: 'Abono inicial en creación',
      observations: 'Abono inicial registrado',
      createdAt: '2026-10-26T12:00:00.000Z'
    },
    {
      id: 'pay-1740000000025', // Duplicate generated a few ms later
      companyId: 'comp-test-123',
      projectId: 'proj-999',
      projectName: 'Proyecto Aviso LED',
      invoiceId: 'inv-888',
      invoiceNumber: 'FAC-1234',
      clientId: 'cli-555',
      clientName: 'Cliente Ejemplo',
      date: '2026-10-26',
      amount: 500000,
      method: 'Transferencia',
      reference: 'Abono inicial en creación',
      observations: 'Abono inicial registrado',
      createdAt: '2026-10-26T12:00:00.025Z'
    }
  ];

  const deduped1 = deduplicatePayments(duplicatedInitialPayments);
  assert(
    deduped1.length === 1 && deduped1[0].id === 'pay-1740000000001' && deduped1[0].amount === 500000,
    '1. Deduplicación automática de abono inicial duplicado por IDs divergentes',
    `De 2 registros idénticos por fecha/monto/proyecto, se preservó exactamente 1 solo abono ($${deduped1[0]?.amount.toLocaleString()}).`
  );

  // Test 2: Valid multiple distinct payments for the same project are NOT incorrectly removed
  const distinctPayments: Payment[] = [
    {
      id: 'pay-initial-1',
      companyId: 'comp-test-123',
      projectId: 'proj-999',
      projectName: 'Proyecto Aviso LED',
      date: '2026-10-26',
      amount: 500000,
      method: 'Transferencia',
      reference: 'Abono inicial en creación',
      createdAt: '2026-10-26T12:00:00.000Z'
    },
    {
      id: 'pay-second-2',
      companyId: 'comp-test-123',
      projectId: 'proj-999',
      projectName: 'Proyecto Aviso LED',
      date: '2026-10-28',
      amount: 300000,
      method: 'Efectivo',
      reference: 'Recibo de caja #401',
      createdAt: '2026-10-28T15:00:00.000Z'
    }
  ];

  const deduped2 = deduplicatePayments(distinctPayments);
  assert(
    deduped2.length === 2,
    '2. Preservación legítima de abonos posteriores válidos',
    `Se mantuvieron ambos abonos distintos legítimos (Total: ${deduped2.length} pagos).`
  );

  // Test 3: Total calculation check
  const totalPaidCalc = deduped1.reduce((sum, p) => sum + p.amount, 0);
  assert(
    totalPaidCalc === 500000,
    '3. Cálculo del total abonado sin duplicidad',
    `El saldo abonado total calculado es $${totalPaidCalc.toLocaleString()} (exactamente 1 vez el valor inicial).`
  );

  console.log(`\n=== RESUMEN: ${passed}/${total} pruebas de no-duplicación aprobadas ===`);
  if (passed === total) {
    console.log('¡VERIFICACIÓN DE ABONO ÚNICO EXITOSA!');
    process.exit(0);
  } else {
    process.exit(1);
  }
};

runSinglePaymentTests();
