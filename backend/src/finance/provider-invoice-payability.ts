import {
  normalizeInvoiceStatus,
  OUTSTANDING_INVOICE_STATUSES,
} from './invoice-status';

const PROVIDER_PAYABLE_STATUSES = new Set<string>(OUTSTANDING_INVOICE_STATUSES);

/** One policy for every provider reservation and delayed-success callback. */
export function isProviderPayableInvoiceStatus(
  status: string | null | undefined,
): boolean {
  return PROVIDER_PAYABLE_STATUSES.has(normalizeInvoiceStatus(status));
}

/** Paid may be repaired only when the ledger proves it is underfunded. */
export function isProviderRepairablePaidStatus(
  status: string | null | undefined,
): boolean {
  return normalizeInvoiceStatus(status) === 'paid';
}
