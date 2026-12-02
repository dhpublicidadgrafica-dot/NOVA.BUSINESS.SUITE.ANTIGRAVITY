import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '@/src/config/firebase';
import { Payment } from '@/src/types';

const COLLECTION_NAME = 'payments';

/**
 * Deduplicates payments to prevent double entries caused by desynchronized local/Firestore IDs or network retries.
 */
export function deduplicatePayments(payments: Payment[]): Payment[] {
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const deduped: Payment[] = [];
  const duplicateIdsToDelete: string[] = [];

  for (const p of payments) {
    if (!p || !p.id) continue;
    if (seenIds.has(p.id)) continue;
    seenIds.add(p.id);

    // Check if this payment is an initial project registration abono
    const isInitialAbono = (p.reference || '').toLowerCase().includes('abono inicial') ||
                           (p.observations || '').toLowerCase().includes('abono inicial');

    // For initial abonos, ensure only ONE initial payment exists per project
    const signature = isInitialAbono
      ? `${p.companyId || ''}_${p.projectId}_${p.amount}_initial_abono`
      : `${p.companyId || ''}_${p.projectId}_${p.invoiceId || ''}_${p.amount}_${p.date}_${(p.reference || '').trim().toLowerCase()}`;

    if (seenSignatures.has(signature)) {
      duplicateIdsToDelete.push(p.id);
      continue;
    }

    seenSignatures.add(signature);
    deduped.push(p);
  }

  // Clean up any redundant duplicate documents from Firestore in the background
  if (duplicateIdsToDelete.length > 0) {
    duplicateIdsToDelete.forEach(dupId => {
      deleteDoc(doc(db, COLLECTION_NAME, dupId)).catch(() => {});
    });
  }

  return deduped;
}
