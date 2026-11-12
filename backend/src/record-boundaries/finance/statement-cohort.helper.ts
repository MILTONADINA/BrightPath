import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { StatementCurrencyTotal } from '../../finance/finance-student-statement.helper';
import { RECORD_BOUNDARY_PAGE_MAX } from '../record-boundary-common.helper';

/**
 * FR-033 / FR-034 (BP-STATEMENT-VIEW-001, BP-BLUEPRINT-0274-R03-AC-001).
 *
 * A statement page and a statement export are two projections of ONE as-of
 * cohort snapshot. Both take their per-currency totals from the cohort-wide
 * `byCurrency` rows, never from the rows of a page, so:
 *  - paging can never remove an obligation from a total;
 *  - a filter narrows the rows and the currency groups shown, never the value
 *    of a currency group that is shown;
 *  - currencies are never summed together (there is no cross-currency total);
 *  - a caller who names a cohort that is no longer current is refused, so the
 *    pages of one walk and the export of the same cohort cannot disagree.
 */

export const STATEMENT_PAGE_DEFAULT = 25;

export type StatementRowKind = 'invoices' | 'payments';

export interface StatementCohortRow {
  id: string;
  currency: string;
  [key: string]: unknown;
}

export interface StatementCohortMeta {
  asOf: string;
  cohortId: string;
  sourceVersion: string;
  currencies: string[];
  coverage: { capped: false; estimated: false };
  authorization: { scope: 'school' | 'tenant' };
  [key: string]: unknown;
}

export interface StatementCohortSnapshot {
  data: {
    invoices: StatementCohortRow[];
    payments: StatementCohortRow[];
    summary: { byCurrency: StatementCurrencyTotal[] };
  };
  meta: StatementCohortMeta;
}

export interface StatementCohortSelector {
  /** The cohort the caller is walking; absent on the first page. */
  cohortId?: string;
  /** The content version the caller is walking; absent on the first page. */
  sourceVersion?: string;
  /** Restrict rows and currency groups to one ISO 4217 code. */
  currency?: string;
}

export interface StatementPageQuery extends StatementCohortSelector {
  kind: StatementRowKind;
  /** Id of the last row of the previous page (keyset cursor). */
  after?: string;
  limit?: number;
}

function cohortStale(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_STATEMENT_COHORT_STALE,
    'This statement changed since it was opened. Reload it from the first page.',
  );
}

/** Refuse a walk or export that names a cohort other than the current one. */
export function assertCurrentCohort(
  snapshot: StatementCohortSnapshot,
  selector: StatementCohortSelector,
): void {
  if (
    (selector.cohortId !== undefined &&
      selector.cohortId !== snapshot.meta.cohortId) ||
    (selector.sourceVersion !== undefined &&
      selector.sourceVersion !== snapshot.meta.sourceVersion)
  ) {
    throw cohortStale();
  }
}

function currencyFilter(selector: StatementCohortSelector) {
  const code = selector.currency?.toUpperCase();
  return <T extends { currency: string }>(rows: readonly T[]): T[] =>
    code ? rows.filter((row) => row.currency === code) : [...rows];
}

/** The cohort-wide currency groups the selector admits; never a page subtotal. */
export function cohortCurrencyTotals(
  snapshot: StatementCohortSnapshot,
  selector: StatementCohortSelector,
): StatementCurrencyTotal[] {
  return currencyFilter(selector)(snapshot.data.summary.byCurrency).map(
    (group) => ({ ...group }),
  );
}

export function clampStatementPageLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isInteger(limit) || limit < 1) {
    return STATEMENT_PAGE_DEFAULT;
  }
  return Math.min(limit, RECORD_BOUNDARY_PAGE_MAX);
}

/** One keyset page of the cohort, with the cohort-wide totals of its currencies. */
export function pageStatementCohort(
  snapshot: StatementCohortSnapshot,
  query: StatementPageQuery,
) {
  assertCurrentCohort(snapshot, query);
  const limit = clampStatementPageLimit(query.limit);
  const rows = currencyFilter(query)(snapshot.data[query.kind]);
  let start = 0;
  if (query.after !== undefined) {
    const index = rows.findIndex((row) => row.id === query.after);
    // A cursor that is not a row of this cohort cannot continue this walk.
    if (index < 0) throw cohortStale();
    start = index + 1;
  }
  const page = rows.slice(start, start + limit);
  const hasMore = start + limit < rows.length;
  return {
    data: page,
    totals: cohortCurrencyTotals(snapshot, query),
    page: {
      kind: query.kind,
      limit,
      returned: page.length,
      cohortRowCount: rows.length,
      nextCursor: hasMore ? page[page.length - 1].id : null,
    },
    meta: cohortMeta(snapshot, query),
  };
}

/** The complete filtered cohort: the same rows every page walk visits, and the same totals. */
export function exportStatementCohort(
  snapshot: StatementCohortSnapshot,
  selector: StatementCohortSelector,
) {
  assertCurrentCohort(snapshot, selector);
  const filter = currencyFilter(selector);
  return {
    data: {
      invoices: filter(snapshot.data.invoices),
      payments: filter(snapshot.data.payments),
    },
    totals: cohortCurrencyTotals(snapshot, selector),
    meta: cohortMeta(snapshot, selector),
  };
}

function cohortMeta(
  snapshot: StatementCohortSnapshot,
  selector: StatementCohortSelector,
) {
  return {
    asOf: snapshot.meta.asOf,
    cohortId: snapshot.meta.cohortId,
    sourceVersion: snapshot.meta.sourceVersion,
    currencies: currencyFilter(selector)(
      snapshot.meta.currencies.map((currency) => ({ currency })),
    ).map((row) => row.currency),
    currencyFilter: selector.currency?.toUpperCase() ?? null,
    coverage: snapshot.meta.coverage,
    authorization: snapshot.meta.authorization,
  };
}
