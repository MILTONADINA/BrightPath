import type { InvoiceItemDto } from './invoices.service';
import { assertClientInvoiceStatus } from './invoice-status';
import { assertInvoiceLinesCoherent } from './invoice-line-coherence';

/** Validate invariants shared by DTO and internal invoice-create callers. */
export function validateInvoiceCreate(
  items: InvoiceItemDto[] | undefined,
  status: string | undefined,
): void {
  assertInvoiceLinesCoherent(items);
  assertClientInvoiceStatus(status);
}
