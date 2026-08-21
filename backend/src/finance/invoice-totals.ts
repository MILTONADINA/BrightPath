import { BadRequestException } from '@nestjs/common';
import type { InvoiceItemDto } from './invoices.service';

/** Convert through integer cents so a 0.01 mismatch cannot become 0.009999… */
const cents = (n: number): number => Math.round((Number(n) || 0) * 100);
const money = (n: number): number => cents(n) / 100;

export interface DerivedInvoiceTotals {
  // justified: this module does its arithmetic in INTEGER CENTS (`cents()`
  // above) precisely so a float cannot drift; these three are the rounded
  // result handed back to the caller, which writes them to @db.Decimal columns.
  subtotal: number; // justified: integer-cents derived total
  discount_amount: number; // justified: integer-cents derived total
  total_amount: number; // justified: integer-cents derived total
}

/**
 * Derive and validate an invoice's monetary anchors server-side (R6-19).
 *
 * The client may supply subtotal / discount_amount / total_amount, but
 * total_amount is the value every downstream money check trusts (payment caps,
 * outstanding balances, reconciliation). We therefore:
 *   - derive subtotal from the line items when items are present (sum of line
 *     amounts), so a caller cannot post 30,000 of items under a subtotal of 1;
 *   - require total_amount === subtotal - discount_amount (cross-field
 *     consistency), rejecting any client total that disagrees;
 *   - clamp discount to never exceed subtotal (no negative totals).
 *
 * Returns the authoritative {subtotal, discount_amount, total_amount} to persist.
 */
export function deriveInvoiceTotals(
  items: InvoiceItemDto[] | undefined,
  clientSubtotal: number | undefined,
  clientDiscount: number | undefined,
  clientTotal: number | undefined,
): DerivedInvoiceTotals {
  const hasItems = Array.isArray(items) && items.length > 0;

  const itemsSum = hasItems
    ? money(items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0))
    : undefined;

  // When line items exist they are authoritative for the subtotal; otherwise
  // fall back to the (bounded) client subtotal, or to the client total.
  const subtotal = money(itemsSum ?? clientSubtotal ?? clientTotal ?? 0);

  const discount = money(clientDiscount ?? 0);
  if (discount > subtotal) {
    throw new BadRequestException(
      `discount_amount (${discount}) cannot exceed subtotal (${subtotal})`,
    );
  }

  const derivedTotal = money(subtotal - discount);

  // If the client also sent a total_amount, it must agree after both values are
  // normalized to integer cents. A mismatch means the client is trying to
  // under- or over-bill relative to the line items / subtotal — reject it.
  if (clientTotal !== undefined && cents(clientTotal) !== cents(derivedTotal)) {
    throw new BadRequestException(
      `total_amount (${money(clientTotal)}) is inconsistent with subtotal - discount_amount (${derivedTotal})`,
    );
  }

  // Likewise a client subtotal that contradicts the line items is rejected.
  if (
    itemsSum !== undefined &&
    clientSubtotal !== undefined &&
    cents(clientSubtotal) !== cents(itemsSum)
  ) {
    throw new BadRequestException(
      `subtotal (${money(clientSubtotal)}) does not match the sum of line items (${itemsSum})`,
    );
  }

  return { subtotal, discount_amount: discount, total_amount: derivedTotal };
}
