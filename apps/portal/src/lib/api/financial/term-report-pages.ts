import { backendApi } from '../backend-api-client';
import {
  assertWithinMaterializationLimit,
  DEFAULT_MATERIALIZATION_LIMIT,
} from '../pagination';
import type { FinancialReportByTerm } from './report-types';
import {
  compareExactMoney,
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
} from '@/lib/exact-money';
import {
  isWireCalendarDate,
  isWireCurrency,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireString,
  isWireUuid,
} from './wire-response-validation';

const FIXED_MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const RATE = /^(?:0|[1-9]\d*)\.\d$/;
const GENERATION = /^[a-f0-9]{32}$/;
const REPORT_STATUSES = new Set(['pending', 'partial', 'overdue', 'paid']);

function isFixedMoney(value: unknown): value is string {
  return typeof value === 'string' && FIXED_MONEY.test(value);
}

function rateFor(expected: bigint, collected: bigint): string {
  if (expected === 0n) return '0.0';
  const tenths = (collected * 1000n + expected / 2n) / expected;
  return `${tenths / 10n}.${tenths % 10n}`;
}

function isRate(value: unknown): value is string {
  return typeof value === 'string' && RATE.test(value) && Number(value) <= 100;
}

/**
 * FR-009 / INV-MONEY-003: an invoice with no recorded currency reports
 * `currency: null` and gets its own bucket; it is never defaulted or merged.
 */
function isReportCurrency(value: unknown): boolean {
  return value === null || isWireCurrency(value);
}

function isReportInvoice(value: unknown): boolean {
  if (!isWireRecord(value)) return false;
  const expected = isFixedMoney(value.total_amount)
    ? exactMoneyMinorUnits(value.total_amount)
    : null;
  const collected = isFixedMoney(value.amount_paid)
    ? exactMoneyMinorUnits(value.amount_paid)
    : null;
  return (
    isWireUuid(value.id) &&
    (value.invoice_number === null || isWireString(value.invoice_number)) &&
    expected !== null &&
    collected !== null &&
    collected <= expected &&
    isReportCurrency(value.currency) &&
    typeof value.status === 'string' &&
    REPORT_STATUSES.has(value.status) &&
    isWireCalendarDate(value.due_date) &&
    isWireString(value.student_name, { allowEmpty: true }) &&
    isWireString(value.admission_number, { allowEmpty: true })
  );
}

function isCurrencyTotal(value: unknown): boolean {
  if (
    !isWireRecord(value) ||
    !isReportCurrency(value.currency) ||
    !isFixedMoney(value.totalExpected) ||
    !isFixedMoney(value.totalCollected) ||
    !isFixedMoney(value.totalOutstanding) ||
    !isRate(value.collectionRate)
  ) {
    return false;
  }
  const expected = exactMoneyMinorUnits(value.totalExpected)!;
  const collected = exactMoneyMinorUnits(value.totalCollected)!;
  const outstanding = exactMoneyMinorUnits(value.totalOutstanding)!;
  return (
    collected <= expected &&
    outstanding === expected - collected &&
    value.collectionRate === rateFor(expected, collected)
  );
}

function assertReportPageShape(
  report: FinancialReportByTerm,
  firstPage: boolean,
): void {
  if (
    !isWireRecord(report) ||
    !Array.isArray(report.invoices) ||
    !Array.isArray(report.currencyTotals) ||
    !isWireRecord(report.meta) ||
    !isWireNonNegativeInteger(report.paidCount) ||
    !isWireNonNegativeInteger(report.pendingCount) ||
    !isWireNonNegativeInteger(report.overdueCount) ||
    typeof report.mixedCurrency !== 'boolean' ||
    !report.invoices.every(isReportInvoice) ||
    !report.currencyTotals.every(isCurrencyTotal) ||
    !isWireNonNegativeInteger(report.meta.total) ||
    !isWireNonNegativeInteger(report.meta.limit) ||
    report.meta.limit < 1 ||
    report.meta.limit > 100 ||
    typeof report.meta.hasMore !== 'boolean' ||
    !GENERATION.test(report.meta.generation) ||
    report.invoices.length > report.meta.limit ||
    report.invoices.length > report.meta.total ||
    report.paidCount + report.pendingCount + report.overdueCount !==
      report.meta.total ||
    (report.meta.hasMore
      ? !isWireString(report.meta.nextCursor, { maxLength: 2048 })
      : report.meta.nextCursor !== null) ||
    (firstPage &&
      report.meta.hasMore !== (report.invoices.length < report.meta.total))
  ) {
    throw new Error('Invalid term report response');
  }
  const currencies = new Set(report.currencyTotals.map((row) => row.currency));
  if (currencies.size !== report.currencyTotals.length) {
    throw new Error('Invalid term report response');
  }
  const only = report.currencyTotals[0]!;
  const empty = report.currencyTotals.length === 0;
  const single = report.currencyTotals.length === 1;
  const topMatches = single
    ? report.mixedCurrency === false &&
      report.currency === only.currency &&
      isFixedMoney(report.totalExpected) &&
      isFixedMoney(report.totalCollected) &&
      isFixedMoney(report.totalOutstanding) &&
      isRate(report.collectionRate) &&
      compareExactMoney(report.totalExpected, only.totalExpected) === 0 &&
      compareExactMoney(report.totalCollected, only.totalCollected) === 0 &&
      compareExactMoney(report.totalOutstanding, only.totalOutstanding) === 0 &&
      report.collectionRate === only.collectionRate
    : empty
      ? report.mixedCurrency === false &&
        isWireCurrency(report.currency) &&
        report.totalExpected === '0.00' &&
        report.totalCollected === '0.00' &&
        report.totalOutstanding === '0.00' &&
        report.collectionRate === '0.0'
      : report.mixedCurrency === true &&
        report.currency === null &&
        report.totalExpected === null &&
        report.totalCollected === null &&
        report.totalOutstanding === null &&
        report.collectionRate === null;
  if (!topMatches) throw new Error('Term report summary is inconsistent');
}

const summaryFingerprint = (report: FinancialReportByTerm) =>
  JSON.stringify({
    currency: report.currency,
    mixedCurrency: report.mixedCurrency,
    totalExpected: report.totalExpected,
    totalCollected: report.totalCollected,
    totalOutstanding: report.totalOutstanding,
    collectionRate: report.collectionRate,
    paidCount: report.paidCount,
    pendingCount: report.pendingCount,
    overdueCount: report.overdueCount,
    currencyTotals: report.currencyTotals,
  });

function assertReportRowsReconcile(report: FinancialReportByTerm): void {
  const buckets = new Map<string | null, { expected: bigint; collected: bigint }>();
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;
  for (const invoice of report.invoices) {
    const expected = exactMoneyMinorUnits(invoice.total_amount);
    const collected = exactMoneyMinorUnits(invoice.amount_paid);
    if (expected === null || collected === null || collected > expected) {
      throw new Error('Term report detail contains invalid money');
    }
    const current = buckets.get(invoice.currency) ?? { expected: 0n, collected: 0n };
    current.expected += expected;
    current.collected += collected;
    buckets.set(invoice.currency, current);
    if (invoice.status === 'paid') paidCount += 1;
    else if (invoice.status === 'overdue') overdueCount += 1;
    else pendingCount += 1;
  }

  if (
    paidCount !== report.paidCount ||
    pendingCount !== report.pendingCount ||
    overdueCount !== report.overdueCount ||
    buckets.size !== report.currencyTotals.length
  ) {
    throw new Error('Term report detail does not reconcile to its summary');
  }
  for (const summary of report.currencyTotals) {
    const detail = buckets.get(summary.currency);
    if (!detail) throw new Error('Term report detail omitted a summary currency');
    const expected = formatExactMoneyMinorUnits(detail.expected);
    const collected = formatExactMoneyMinorUnits(detail.collected);
    const outstanding = formatExactMoneyMinorUnits(detail.expected - detail.collected);
    if (
      compareExactMoney(expected, summary.totalExpected) !== 0 ||
      compareExactMoney(collected, summary.totalCollected) !== 0 ||
      compareExactMoney(outstanding, summary.totalOutstanding) !== 0
    ) {
      throw new Error('Term report currency totals do not reconcile to its detail');
    }
  }
}

/** Materialize a complete term detail under the shared explicit client ceiling. */
export async function fetchFinancialReportByTerm(
  termId: string,
): Promise<FinancialReportByTerm> {
  const invoices: FinancialReportByTerm['invoices'] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  let first: FinancialReportByTerm | undefined;
  let expectedSummary: string | undefined;
  let expectedTotal: number | undefined;
  let expectedGeneration: string | undefined;

  while (true) {
    const { data: report } = await backendApi.get<FinancialReportByTerm>(
      '/finance/reports/by-term',
      { params: { termId, limit: 100, ...(after ? { after } : {}) } },
    );
    assertReportPageShape(report, after === undefined);
    first ??= report;
    expectedSummary ??= summaryFingerprint(report);
    expectedTotal ??= report.meta.total;
    expectedGeneration ??= report.meta.generation;
    if (
      report.meta.total !== expectedTotal ||
      summaryFingerprint(report) !== expectedSummary ||
      report.meta.generation !== expectedGeneration
    ) {
      throw new Error('Term report changed while its detail pages were loading');
    }
    assertWithinMaterializationLimit(report.meta.total, {
      maxRows: DEFAULT_MATERIALIZATION_LIMIT,
      resource: 'Term financial report',
    });
    for (const invoice of report.invoices) {
      if (seen.has(`row:${invoice.id}`)) {
        throw new Error('Term report pagination returned a duplicate invoice');
      }
      seen.add(`row:${invoice.id}`);
      invoices.push(invoice);
    }
    if (!report.meta.hasMore) break;
    const next = report.meta.nextCursor;
    if (report.invoices.length === 0) {
      throw new Error('Term report claimed more rows but returned an empty page');
    }
    if (!next || next === after || seen.has(next)) {
      throw new Error('Term report pagination did not advance its cursor');
    }
    seen.add(next);
    after = next;
  }

  if (!first) throw new Error('Term report returned no response');
  if (invoices.length !== expectedTotal) {
    throw new Error('Term report detail did not reconcile to its authoritative total');
  }
  const complete = {
    ...first,
    invoices,
    meta: {
      total: expectedTotal,
      limit: first.meta.limit,
      hasMore: false,
      nextCursor: null,
      generation: expectedGeneration,
      complete: true,
    },
  };
  assertReportRowsReconcile(complete);
  return complete;
}
