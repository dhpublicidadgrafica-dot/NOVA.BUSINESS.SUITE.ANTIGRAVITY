import { InvoiceStatus } from '@/src/types';

/**
 * Calculates profit from billed invoice value and direct project costs
 * Regla: GANANCIA = VALOR FACTURADO - COSTOS DEL PROYECTO
 */
export function calculateProfit(invoiceValue: number, totalCosts: number): number {
  return (invoiceValue || 0) - (totalCosts || 0);
}

/**
 * Calculates profit margin percentage
 * Regla: MARGEN = GANANCIA / VALOR FACTURADO * 100
 */
export function calculateProfitMargin(profit: number, invoiceValue: number): number {
  if (!invoiceValue || invoiceValue <= 0) return 0;
  return Number(((profit / invoiceValue) * 100).toFixed(1));
}

/**
 * Calculates pending balance
 * Regla: SALDO = VALOR FACTURADO - TOTAL ABONOS
 */
export function calculateBalance(invoiceValue: number, totalPaid: number): number {
  const balance = (invoiceValue || 0) - (totalPaid || 0);
  return balance > 0 ? balance : 0;
}

/**
 * Determines invoice status based on amount, total paid, and due date
 * Reglas de negocio:
 * 1. PAGADA: saldo <= 0
 * 2. ABONO PARCIAL: saldo > 0 y pagos > 0
 * 3. PENDIENTE: no existen pagos (pagos == 0) y no vencida
 * 4. VENCIDA: fecha actual > fecha vencimiento y saldo > 0
 */
export function determineInvoiceStatus(value: number, totalPaid: number, dueDateStr?: string): InvoiceStatus {
  const balance = calculateBalance(value, totalPaid);
  
  if (balance <= 0 && value > 0) {
    return 'PAGADA';
  }

  if (dueDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr.includes('T') ? dueDateStr : `${dueDateStr}T23:59:59`);
    if (today > due && balance > 0) {
      return 'VENCIDA';
    }
  }

  if (totalPaid > 0 && balance > 0) {
    return 'ABONO PARCIAL';
  }

  return 'PENDIENTE';
}

/**
 * Calculates average ticket
 * Regla: VENTAS TOTALES / NÚMERO DE PROYECTOS
 */
export function calculateAverageTicket(totalSales: number, projectCount: number): number {
  if (projectCount <= 0) return 0;
  return Math.round(totalSales / projectCount);
}

/**
 * Calculates overall margin percentage
 * Regla: GANANCIA TOTAL / VENTAS TOTALES * 100
 */
export function calculateTotalMargin(totalProfit: number, totalSales: number): number {
  if (totalSales <= 0) return 0;
  return Number(((totalProfit / totalSales) * 100).toFixed(1));
}
