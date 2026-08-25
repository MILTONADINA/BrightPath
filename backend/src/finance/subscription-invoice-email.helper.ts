import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

interface SubscriptionInvoiceEmailRow {
  invoice_number: string;
  amount: unknown;
  tax_amount: unknown;
  total_amount: unknown;
  currency: string | null;
  billing_period_start: Date;
  billing_period_end: Date;
  due_date: Date;
  status: string | null;
  line_items: unknown;
}

function invalid(message: string): never {
  throw new UnprocessableEntityException(
    `Invoice billing breakdown is invalid: ${message}`,
  );
}

function exactMoney(value: unknown, field: string): Prisma.Decimal {
  try {
    const amount = new Prisma.Decimal(value as Prisma.Decimal.Value);
    if (
      !amount.isFinite() ||
      amount.isNegative() ||
      amount.decimalPlaces() > 2
    ) {
      return invalid(field);
    }
    return amount;
  } catch {
    return invalid(field);
  }
}

function currencyCode(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return PLATFORM_DEFAULT_CURRENCY;
  }
  if (typeof value !== 'string' || !/^[A-Za-z]{3}$/.test(value.trim())) {
    return invalid('currency');
  }
  return value.trim().toUpperCase();
}

function calendarDay(value: Date, field: string): string {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    return invalid(field);
  }
  return value.toISOString().slice(0, 10);
}

function oneLine(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const printable = Array.from(value, (character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint < 32 || (codePoint >= 127 && codePoint <= 159)
      ? ' '
      : character;
  }).join('');
  return printable.trim() || fallback;
}

/** Render the stored invoice facts; never replace them with a generic charge. */
export function renderSubscriptionInvoiceEmail(
  invoice: SubscriptionInvoiceEmailRow,
): { subject: string; text: string } {
  const currency = currencyCode(invoice.currency);
  const subtotal = exactMoney(invoice.amount, 'subtotal');
  const tax = exactMoney(invoice.tax_amount ?? 0, 'tax');
  const total = exactMoney(invoice.total_amount, 'total');
  if (!subtotal.add(tax).equals(total)) invalid('subtotal plus tax');

  if (!Array.isArray(invoice.line_items) || invoice.line_items.length === 0) {
    invalid('line items');
  }
  const lines = invoice.line_items.map((raw, index) => {
    if (typeof raw !== 'object' || raw === null) invalid(`line ${index + 1}`);
    const item = raw as {
      description?: unknown;
      amount?: unknown;
      currency?: unknown;
    };
    const description = oneLine(item.description, '');
    if (!description) invalid(`line ${index + 1} description`);
    if (
      item.currency !== undefined &&
      item.currency !== null &&
      currencyCode(item.currency) !== currency
    ) {
      invalid(`line ${index + 1} currency`);
    }
    const amount = exactMoney(item.amount, `line ${index + 1} amount`);
    return { description, amount };
  });
  const lineTotal = lines.reduce(
    (sum, line) => sum.add(line.amount),
    new Prisma.Decimal(0),
  );
  if (!lineTotal.equals(subtotal) && !lineTotal.equals(total)) {
    invalid('line item total');
  }

  const start = calendarDay(invoice.billing_period_start, 'period start');
  const end = calendarDay(invoice.billing_period_end, 'period end');
  if (start > end) invalid('billing period');
  const due = calendarDay(invoice.due_date, 'due date');
  const invoiceNumber = oneLine(invoice.invoice_number, 'Invoice');
  const itemText = lines
    .map(
      (line) => `- ${line.description} — ${currency} ${line.amount.toFixed(2)}`,
    )
    .join('\n');

  return {
    subject: `Subscription Invoice ${invoiceNumber}`,
    text: [
      `Invoice: ${invoiceNumber}`,
      `Billing period: ${start} — ${end}`,
      'Items:',
      itemText,
      `Subtotal: ${currency} ${subtotal.toFixed(2)}`,
      `Tax: ${currency} ${tax.toFixed(2)}`,
      `Total: ${currency} ${total.toFixed(2)}`,
      `Due: ${due}`,
      `Status: ${oneLine(invoice.status, 'pending')}`,
    ].join('\n'),
  };
}
