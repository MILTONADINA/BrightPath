import { BadRequestException } from '@nestjs/common';
import type { InvoiceItemDto } from './invoices.service';

/**
 * Reject incoherent invoice lines (finding 9).
 *
 * A line is persisted as { amount, quantity, unit_price }, but deriveInvoiceTotals
 * charges item.amount only. If the stored quantity x unit_price disagrees with
 * amount, the invoice renders one price while billing another, so compare integer
 * cents before the write.
 *
 * invoice_items.quantity is an Int. Reject zero/fractional values here as well as
 * at the HTTP edge so an internal caller cannot turn them into a Prisma 500.
 */
export function assertInvoiceLinesCoherent(
  items: InvoiceItemDto[] | undefined,
): void {
  if (!Array.isArray(items)) return;
  for (const item of items) {
    const quantity = Number(item.quantity ?? 1);
    const unitPrice = Number(item.unit_price ?? item.amount);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException(
        `invoice line "${item.description}" quantity must be a positive whole number`,
      );
    }
    if (
      (item.quantity != null || item.unit_price != null) &&
      Math.round((Number(item.amount) || 0) * 100) !==
        Math.round(quantity * unitPrice * 100)
    ) {
      throw new BadRequestException(
        `invoice line "${item.description}" amount (${item.amount}) does not equal quantity (${quantity}) x unit_price (${unitPrice})`,
      );
    }
  }
}
