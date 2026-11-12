import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { labelMoney } from './currency-default';

export interface PdfLineItem {
  description?: unknown;
  amount?: unknown;
}

const decimal = (value: unknown, field: string) => {
  try {
    return new Prisma.Decimal((value ?? 0) as Prisma.Decimal.Value);
  } catch {
    throw new ConflictException(`Stored ${field} is not an exact money value`);
  }
};

export const pdfMoneyValue = (value: unknown) =>
  decimal(value, 'document amount');

const sumItems = (items: readonly PdfLineItem[]) =>
  items.reduce(
    (sum, item) => sum.plus(decimal(item.amount, 'line item amount')),
    new Prisma.Decimal(0),
  );

/**
 * FR-009: a document line carries the record's own unit or the render is
 * refused (FINANCE.CURRENCY.UNRESOLVED). renderFinancePdf rejects with that
 * error, so no partial document with a guessed unit is ever produced.
 */
export const displayMoney = (
  currency: string | null | undefined,
  value: Prisma.Decimal,
  context = 'school document',
) => labelMoney(currency, value.toFixed(2), context);

/** INV-MONEY-010: a document is rendered only when its components reconcile. */
export function schoolInvoicePdfAmounts(invoice: {
  subtotal?: unknown;
  discount_amount?: unknown;
  total_amount?: unknown;
  amount_paid?: unknown;
  invoiceItems?: readonly PdfLineItem[] | null;
}) {
  const items = invoice.invoiceItems ?? [];
  const itemSubtotal = sumItems(items);
  const subtotal = decimal(
    invoice.subtotal ?? (items.length ? itemSubtotal : invoice.total_amount),
    'invoice subtotal',
  );
  const discount = decimal(invoice.discount_amount, 'invoice discount');
  const total = decimal(invoice.total_amount, 'invoice total');
  const paid = decimal(invoice.amount_paid, 'invoice paid amount');
  if (items.length && !itemSubtotal.equals(subtotal)) {
    throw new ConflictException(
      'Invoice PDF cannot reconcile line items to its stored subtotal',
    );
  }
  if (!subtotal.minus(discount).equals(total)) {
    throw new ConflictException(
      'Invoice PDF cannot reconcile subtotal minus discount to total',
    );
  }
  return { subtotal, discount, total, paid, balance: total.minus(paid) };
}

/** Subscription documents use amount as subtotal and add tax to reach total. */
export function subscriptionInvoicePdfAmounts(invoice: {
  amount?: unknown;
  tax_amount?: unknown;
  total_amount?: unknown;
  line_items?: unknown;
}) {
  const items = Array.isArray(invoice.line_items)
    ? (invoice.line_items as PdfLineItem[])
    : [];
  const subtotal = decimal(invoice.amount, 'subscription subtotal');
  const tax = decimal(invoice.tax_amount, 'subscription tax');
  const total = decimal(invoice.total_amount, 'subscription total');
  if (items.length && !sumItems(items).equals(subtotal)) {
    throw new ConflictException(
      'Subscription invoice PDF cannot reconcile line items to subtotal',
    );
  }
  if (!subtotal.plus(tax).equals(total)) {
    throw new ConflictException(
      'Subscription invoice PDF cannot reconcile subtotal plus tax to total',
    );
  }
  return { items, subtotal, tax, total };
}

export const displayPlatformMoney = (
  currency: string | null | undefined,
  value: Prisma.Decimal,
) => displayMoney(currency, value, 'platform document');
