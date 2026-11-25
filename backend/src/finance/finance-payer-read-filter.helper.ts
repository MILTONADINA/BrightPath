import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { RelationshipReadAudience } from '../common/guards/relationship-read-purposes.decorator';
import { decimalFromUnknown } from './exact-decimal.helper';

/**
 * FR-021 / US-21.9 / P3 matrix P-02: once a caller is admitted as a PAYER (and
 * not as a guardian), every finance read answers only that payer's delegated
 * obligations. Nothing is substituted: no zero amount, no first invoice, no
 * all-students default, and an undelegated row is dropped rather than shown
 * with a masked amount.
 *
 * The request fields come from the server-side relationship decision (the
 * guard); they are never read from the client.
 */

export interface PayerReadRequest {
  relationshipReadAudience?: RelationshipReadAudience;
  relationshipReadInvoiceIds?: string[];
}

export interface PayerInvoiceRow {
  id: string;
  currency: string;
  total_amount: string;
  amount_paid: string | null;
}

export interface PayerPaymentRow {
  invoice_id: string | null;
}

export interface PayerCurrencyTotal {
  currency: string;
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
}

export interface PayerStatementSummary {
  totalInvoiced: string | null;
  totalPaid: string | null;
  totalOutstanding: string | null;
  currencies: string[];
  byCurrency: PayerCurrencyTotal[];
}

export interface PayerStatementData {
  invoices: readonly unknown[];
  payments: readonly unknown[];
  summary: {
    totalInvoiced: string | null;
    totalPaid: string | null;
    totalOutstanding: string | null;
    currencies: string[];
    byCurrency: unknown[];
  };
}

/** Narrow a statement row to a record so an unknown row is never trusted. */
function asRecord(row: unknown): Record<string, unknown> | null {
  return typeof row === 'object' && row !== null
    ? (row as Record<string, unknown>)
    : null;
}

function delegatedInvoiceRow(
  row: unknown,
  allowed: ReadonlySet<string>,
): (PayerInvoiceRow & Record<string, unknown>) | null {
  const record = asRecord(row);
  if (!record || typeof record.id !== 'string' || !allowed.has(record.id)) {
    return null;
  }
  return record as PayerInvoiceRow & Record<string, unknown>;
}

function delegatedPaymentRow(
  row: unknown,
  allowed: ReadonlySet<string>,
): (PayerPaymentRow & Record<string, unknown>) | null {
  const record = asRecord(row);
  if (!record || typeof record.invoice_id !== 'string') return null;
  return allowed.has(record.invoice_id)
    ? (record as PayerPaymentRow & Record<string, unknown>)
    : null;
}

/** The delegated invoice ids, as a membership set. */
export function payerInvoiceIdSet(
  invoiceIds: readonly string[] | undefined,
): Set<string> {
  return new Set(invoiceIds ?? []);
}

/** Keep only rows the payer is delegated for; never widen, never mask. */
export function restrictRowsForPayer<T extends { id: string }>(
  rows: readonly T[],
  allowedInvoiceIds: ReadonlySet<string>,
): T[] {
  return rows.filter((row) => allowedInvoiceIds.has(row.id));
}

/**
 * Keep only payments that settled a delegated obligation. A payment with no
 * invoice link cannot be attributed to a delegation, so a payer never sees it.
 */
export function restrictPaymentsForPayer<T extends PayerPaymentRow>(
  rows: readonly T[],
  allowedInvoiceIds: ReadonlySet<string>,
): T[] {
  return rows.filter(
    (row) => row.invoice_id !== null && allowedInvoiceIds.has(row.invoice_id),
  );
}

/**
 * Per-currency totals over the delegated invoices only. A scalar total is
 * meaningful in exactly one currency; with zero or several currencies it stays
 * null and `byCurrency` carries the truth (FR-033: currencies are never summed
 * across denominations).
 */
export function summarisePayerInvoices(
  invoices: readonly PayerInvoiceRow[],
): PayerStatementSummary {
  const groups = new Map<
    string,
    { invoiced: Prisma.Decimal; paid: Prisma.Decimal }
  >();
  for (const invoice of invoices) {
    const entry = groups.get(invoice.currency) ?? {
      invoiced: new Prisma.Decimal(0),
      paid: new Prisma.Decimal(0),
    };
    entry.invoiced = entry.invoiced.plus(
      decimalFromUnknown(invoice.total_amount),
    );
    entry.paid = entry.paid.plus(decimalFromUnknown(invoice.amount_paid));
    groups.set(invoice.currency, entry);
  }
  const byCurrency = [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, totals]) => ({
      currency,
      totalInvoiced: totals.invoiced.toFixed(2),
      totalPaid: totals.paid.toFixed(2),
      totalOutstanding: totals.invoiced.minus(totals.paid).toFixed(2),
    }));
  const only = byCurrency.length === 1 ? byCurrency[0] : null;
  return {
    totalInvoiced: only?.totalInvoiced ?? null,
    totalPaid: only?.totalPaid ?? null,
    totalOutstanding: only?.totalOutstanding ?? null,
    currencies: byCurrency.map((row) => row.currency),
    byCurrency,
  };
}

/** Statement data (invoices, payments, summary) narrowed to delegated items. */
export function restrictStatementForPayer(
  data: PayerStatementData,
  allowedInvoiceIds: ReadonlySet<string>,
): {
  invoices: (PayerInvoiceRow & Record<string, unknown>)[];
  payments: (PayerPaymentRow & Record<string, unknown>)[];
  summary: PayerStatementSummary;
} {
  const invoices = data.invoices
    .map((row) => delegatedInvoiceRow(row, allowedInvoiceIds))
    .filter(
      (row): row is PayerInvoiceRow & Record<string, unknown> => row !== null,
    );
  const payments = data.payments
    .map((row) => delegatedPaymentRow(row, allowedInvoiceIds))
    .filter(
      (row): row is PayerPaymentRow & Record<string, unknown> => row !== null,
    );
  return {
    invoices,
    payments,
    summary: summarisePayerInvoices(invoices),
  };
}

export interface PayerPageMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  [key: string]: unknown;
}

/**
 * A bounded payer page is exactly the visible cohort, so its metadata must not
 * keep advertising rows (or a count) the payer cannot see.
 */
export function payerPageMeta(
  meta: PayerPageMeta,
  visible: number,
): PayerPageMeta {
  return {
    ...meta,
    limit: meta.limit,
    total: visible,
    hasMore: false,
    nextCursor: null,
  };
}

/**
 * The financial-summary response body. A guardian (or staff, or the learner)
 * gets the statement it already had; a payer gets the same shape restricted to
 * its delegated obligations with totals recomputed from those rows only.
 */
export function payerAwareFinancialSummary(
  stmt: PayerStatementData,
  req: PayerReadRequest,
) {
  const data =
    req.relationshipReadAudience === 'payer'
      ? restrictStatementForPayer(
          stmt,
          payerInvoiceIdSet(req.relationshipReadInvoiceIds),
        )
      : stmt;
  return {
    invoices: data.invoices,
    payments: data.payments,
    summary: {
      totalInvoiced: data.summary.totalInvoiced,
      totalPaid: data.summary.totalPaid,
      balance: data.summary.totalOutstanding,
      currencies: data.summary.currencies,
      byCurrency: data.summary.byCurrency,
    },
  };
}

/**
 * The invoice page body. A guardian/staff/self read is returned unchanged; a
 * payer read keeps only delegated invoices and reports that smaller cohort as
 * its own complete page.
 */
export function payerAwareInvoicePage<T extends { id: string }>(
  page: { data: T[]; meta: PayerPageMeta },
  req: PayerReadRequest,
): { data: T[]; meta: PayerPageMeta } {
  if (req.relationshipReadAudience !== 'payer') return page;
  const data = restrictRowsForPayer(
    page.data,
    payerInvoiceIdSet(req.relationshipReadInvoiceIds),
  );
  return { data, meta: payerPageMeta(page.meta, data.length) };
}

/**
 * The payment-history page body: a payer sees the settlements of its delegated
 * obligations only, and the page reports that smaller cohort as complete.
 */
export function payerAwarePaymentHistory<
  T extends PayerPaymentRow & { id: string },
>(
  page: { data: T[]; meta: PayerPageMeta },
  req: PayerReadRequest,
): { data: T[]; meta: PayerPageMeta } {
  if (req.relationshipReadAudience !== 'payer') return page;
  const data = restrictPaymentsForPayer(
    page.data,
    payerInvoiceIdSet(req.relationshipReadInvoiceIds),
  );
  return { data, meta: payerPageMeta(page.meta, data.length) };
}

/**
 * Refuse an invoice the caller is not delegated for. A payer asking for another
 * family's (or an unrelated) invoice answers `404`, identically to an invoice
 * that does not exist (no disclosure oracle).
 */
export function assertPayerMayReadInvoice(
  req: PayerReadRequest,
  invoiceId: string,
): void {
  if (req.relationshipReadAudience !== 'payer') return;
  if (!payerInvoiceIdSet(req.relationshipReadInvoiceIds).has(invoiceId)) {
    throw new NotFoundException('Invoice not found');
  }
}

/** Delegated ids for a payer-only PDF read; undefined leaves the read alone. */
export function payerInvoiceScope(
  req: PayerReadRequest,
): readonly string[] | undefined {
  return req.relationshipReadAudience === 'payer'
    ? [...payerInvoiceIdSet(req.relationshipReadInvoiceIds)]
    : undefined;
}
