import { BadRequestException } from '@nestjs/common';
import type { InvoiceItemDto } from './invoices.service';
import { minorUnitsFromMoney } from './exact-decimal.helper';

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
    const quantity = Number(item.quantity ?? 1); // justified: validated whole item count; unit prices and line amounts remain exact minor units.
    const unitPrice = minorUnitsFromMoney(item.unit_price ?? item.amount);
    const amount = minorUnitsFromMoney(item.amount);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException(
        `invoice line "${item.description}" quantity must be a positive whole number`,
      );
    }
    if (
      unitPrice === null ||
      unitPrice < 0n ||
      amount === null ||
      amount < 0n
    ) {
      throw new BadRequestException(
        `invoice line "${item.description}" money must use exact non-negative cents`,
      );
    }
    if (
      (item.quantity != null || item.unit_price != null) &&
      amount !== BigInt(quantity) * unitPrice
    ) {
      throw new BadRequestException(
        `invoice line "${item.description}" amount (${item.amount}) does not equal quantity (${quantity}) x unit_price (${item.unit_price ?? item.amount})`,
      );
    }
  }
}
