/**
 * FR-033 (BP-STATEMENT-VIEW-001, BP-STATEMENT-VIEW-AC-001,
 * BP-BLUEPRINT-0274-R03-AC-001): a statement is a scoped multi-currency view of
 * a complete stable as-of cohort with row currency, source version, coverage
 * and authorization explicit; currencies are never summed, and a filtered,
 * paginated view and an export of the same cohort agree exactly by currency.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { statementCohortId } from '../../finance/finance-statement-digest.helper';
import { assertRowsMatchCurrencyTotals } from '../../finance/finance-student-statement.helper';
import {
  exportStatementCohort,
  pageStatementCohort,
  type StatementCohortSnapshot,
} from './statement-cohort.helper';

const COHORT = 'a'.repeat(64);
const VERSION = 'b'.repeat(64);

function invoice(
  id: string,
  currency: string,
  total: string,
  paid: string,
  status = 'partial',
) {
  return { id, currency, total_amount: total, amount_paid: paid, status };
}

function snapshot(): StatementCohortSnapshot {
  const invoices = [
    invoice('i1', 'KES', '300000.00', '100000.00'),
    invoice('i2', 'USD', '10000.00', '2500.00'),
    invoice('i3', 'KES', '50000.00', '0.00', 'pending'),
    invoice('i4', 'USD', '700.00', '0.00', 'cancelled'),
    invoice('i5', 'KES', '1000.00', '1000.00', 'paid'),
  ];
  return {
    data: {
      invoices,
      payments: [
        { id: 'p1', currency: 'KES', amount: '100000.00', status: 'completed' },
        { id: 'p2', currency: 'USD', amount: '2500.00', status: 'pending' },
        { id: 'p3', currency: 'KES', amount: '1000.00', status: 'disputed' },
      ],
      summary: {
        byCurrency: [
          {
            currency: 'KES',
            totalInvoiced: '351000.00',
            totalPaid: '101000.00',
            totalOutstanding: '250000.00',
          },
          {
            currency: 'USD',
            totalInvoiced: '10000.00',
            totalPaid: '2500.00',
            totalOutstanding: '7500.00',
          },
        ],
      },
    },
    meta: {
      asOf: '2026-11-12T06:00:00.000Z',
      cohortId: COHORT,
      sourceVersion: VERSION,
      currencies: ['KES', 'USD'],
      coverage: { capped: false, estimated: false },
      authorization: { scope: 'school' },
    },
  };
}

function refusal(fn: () => unknown): ErrorCode | undefined {
  try {
    fn();
  } catch (error) {
    return (error as DomainException).code;
  }
  return undefined;
}

describe('FR-033 as-of cohort identity', () => {
  const base = {
    tenantId: 't',
    studentId: 's',
    authorization: { scope: 'school' as const, organizationIds: ['o2', 'o1'] },
    invoiceIds: ['i2', 'i1'],
    paymentIds: ['p1'],
  };

  it('does not depend on database return order', () => {
    expect(statementCohortId(base)).toBe(
      statementCohortId({
        ...base,
        authorization: { scope: 'school', organizationIds: ['o1', 'o2'] },
        invoiceIds: ['i1', 'i2'],
      }),
    );
  });

  it('changes when membership or authorization changes', () => {
    const id = statementCohortId(base);
    expect(statementCohortId({ ...base, invoiceIds: ['i1'] })).not.toBe(id);
    expect(statementCohortId({ ...base, paymentIds: [] })).not.toBe(id);
    expect(
      statementCohortId({
        ...base,
        authorization: { scope: 'tenant', organizationIds: [] },
      }),
    ).not.toBe(id);
  });
});

describe('FR-033 rows and per-currency totals agree', () => {
  it('accepts totals that equal the owing rows of each currency', () => {
    const s = snapshot();
    expect(
      refusal(() =>
        assertRowsMatchCurrencyTotals(
          s.data.invoices as never,
          s.data.summary.byCurrency,
        ),
      ),
    ).toBeUndefined();
  });

  it('refuses totals that came from a different cohort', () => {
    const s = snapshot();
    const drifted = s.data.summary.byCurrency.map((g) =>
      g.currency === 'USD' ? { ...g, totalInvoiced: '10700.00' } : g,
    );
    expect(
      refusal(() =>
        assertRowsMatchCurrencyTotals(s.data.invoices as never, drifted),
      ),
    ).toBe(ErrorCode.INTERNAL_ERROR);
  });
});

describe('FR-033 paginated view and export of the same cohort', () => {
  function walk(kind: 'invoices' | 'payments', currency?: string, limit = 2) {
    const s = snapshot();
    const rows: unknown[] = [];
    let after: string | undefined;
    const totals: string[] = [];
    for (;;) {
      const page = pageStatementCohort(s, {
        kind,
        after,
        limit,
        currency,
        cohortId: COHORT,
        sourceVersion: VERSION,
      });
      rows.push(...page.data);
      totals.push(JSON.stringify(page.totals));
      if (!page.page.nextCursor) return { rows, totals };
      after = page.page.nextCursor;
    }
  }

  it('every page carries the same cohort-wide totals; paging never removes an obligation', () => {
    const { rows, totals } = walk('invoices', undefined, 2);
    expect(rows).toHaveLength(5);
    expect(new Set(totals).size).toBe(1);
    const exported = exportStatementCohort(snapshot(), {
      cohortId: COHORT,
      sourceVersion: VERSION,
    });
    expect(JSON.stringify(exported.totals)).toBe(totals[0]);
    expect(exported.data.invoices).toEqual(rows);
  });

  it('a currency filter narrows rows and groups but never changes a group value', () => {
    const view = walk('invoices', 'USD', 1);
    const exported = exportStatementCohort(snapshot(), {
      currency: 'USD',
      cohortId: COHORT,
    });
    expect(exported.totals).toEqual([
      {
        currency: 'USD',
        totalInvoiced: '10000.00',
        totalPaid: '2500.00',
        totalOutstanding: '7500.00',
      },
    ]);
    expect(JSON.stringify(exported.totals)).toBe(view.totals[0]);
    expect(exported.data.invoices).toEqual(view.rows);
    expect(exported.meta.currencies).toEqual(['USD']);
  });

  it('never presents a cross-currency total', () => {
    const page = pageStatementCohort(snapshot(), { kind: 'invoices' });
    expect(page.totals.map((g) => g.currency)).toEqual(['KES', 'USD']);
    expect(page).not.toHaveProperty('total');
    expect(page.meta.coverage).toEqual({ capped: false, estimated: false });
    expect(page.meta.authorization).toEqual({ scope: 'school' });
    expect(page.meta.asOf).toBe('2026-11-12T06:00:00.000Z');
  });

  it('refuses a walk or export of a cohort that is no longer current', () => {
    const s = snapshot();
    expect(
      refusal(() =>
        pageStatementCohort(s, { kind: 'invoices', cohortId: 'c'.repeat(64) }),
      ),
    ).toBe(ErrorCode.FINANCE_STATEMENT_COHORT_STALE);
    expect(
      refusal(() =>
        exportStatementCohort(s, { sourceVersion: 'd'.repeat(64) }),
      ),
    ).toBe(ErrorCode.FINANCE_STATEMENT_COHORT_STALE);
    expect(
      refusal(() =>
        pageStatementCohort(s, { kind: 'invoices', after: 'not-a-row' }),
      ),
    ).toBe(ErrorCode.FINANCE_STATEMENT_COHORT_STALE);
  });

  it('bounds a page at 100 rows', () => {
    const page = pageStatementCohort(snapshot(), {
      kind: 'invoices',
      limit: 1000,
    });
    expect(page.page.limit).toBe(100);
  });
});
