import { backendApi } from '../backend-api-client';
import {
  assertWithinMaterializationLimit,
  DEFAULT_MATERIALIZATION_LIMIT,
} from '../pagination';
import type { FinancialReportByTerm } from './report-types';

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

  while (true) {
    const { data: report } = await backendApi.get<FinancialReportByTerm>(
      '/finance/reports/by-term',
      { params: { termId, limit: 100, ...(after ? { after } : {}) } },
    );
    if (
      typeof report.meta?.total !== 'number' ||
      typeof report.meta.limit !== 'number' ||
      typeof report.meta.hasMore !== 'boolean'
    ) {
      throw new Error('Term report omitted authoritative pagination metadata');
    }
    first ??= report;
    expectedSummary ??= summaryFingerprint(report);
    expectedTotal ??= report.meta.total;
    if (
      report.meta.total !== expectedTotal ||
      summaryFingerprint(report) !== expectedSummary
    ) {
      throw new Error('Term report changed while its detail pages were loading');
    }
    assertWithinMaterializationLimit(report.meta.total, {
      maxRows: DEFAULT_MATERIALIZATION_LIMIT,
      resource: 'Term financial report',
    });
    invoices.push(...report.invoices);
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
  return {
    ...first,
    invoices,
    meta: {
      total: expectedTotal,
      limit: first.meta.limit,
      hasMore: false,
      nextCursor: null,
      complete: true,
    },
  };
}
