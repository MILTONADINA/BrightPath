import { BadRequestException } from '@nestjs/common';
import type { InvoiceItemDto } from './invoices.service';

/**
 * Reject incoherent invoice lines (finding 9).
 *
 * A line is persisted as { amount, quantity, unit_price }, but deriveInvoiceTotals
 * charges item.amount only. When a caller supplies BOTH quantity>1 and unit_price,
 * the line renders "qty x unit_price = qty*unit_price" while the invoice charges
 * `amount`. If those disagree the invoice under- or over-bills relative to what the
 * line displays, so require amount == quantity * unit_price (within a 1-cent epsilon).
 *
 * The default case (quantity omitted -> 1, unit_price -> amount) is left untouched:
 * it is only enforced when the caller explicitly sends quantity>1 AND unit_price.
 */
export function assertInvoiceLinesCoherent(
  items: InvoiceItemDto[] | undefined,
): void {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unit_price);
    if (
      item.quantity != null &&
      item.unit_price != null &&
      // R77: was `quantity > 1`, which skipped FRACTIONAL lines (0<q<1, e.g. a
      // half-term fee) — a client could then set amount ≠ q×unit_price and
      // over/under-bill. Enforce coherence for any supplied q>0 except the q==1
      // convention (where `amount` is the authoritative single-line total).
      quantity > 0 &&
      quantity !== 1 &&
      Math.abs((Number(item.amount) || 0) - quantity * unitPrice) > 0.01
    ) {
      throw new BadRequestException(
        `invoice line "${item.description}" amount (${item.amount}) does not equal quantity (${quantity}) x unit_price (${unitPrice})`,
      );
    }
  }
}
