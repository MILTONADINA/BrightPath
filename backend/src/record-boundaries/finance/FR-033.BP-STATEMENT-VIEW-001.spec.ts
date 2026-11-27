import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { statementCohortId } from '../../finance/finance-statement-digest.helper';
import { assertRowsMatchCurrencyTotals } from '../../finance/finance-student-statement.helper';
import {
  exportStatementCohort,
  pageStatementCohort,
  type StatementCohortSnapshot,
} from './statement-cohort.helper';

const COHORT = 'e'.repeat(64);
const VERSION = 'f'.repeat(64);

const inv = (
  id: string,
  currency: string,
  total: string,
  paid: string,
  status = 'partial',
) => ({
  id,
  currency,
  total_amount: total,
  amount_paid: paid,
  status,
});

function snapshot(): StatementCohortSnapshot {
  return {
    data: {
      invoices: [
        inv('i1', 'GHS', '900.00', '300.00'),
        inv('i2', 'USD', '120.00', '20.00'),
        inv('i3', 'GHS', '50.00', '0.00', 'pending'),
        inv('i4', 'USD', '80.00', '0.00', 'cancelled'),
        inv('i5', 'GHS', '10.00', '10.00', 'paid'),
      ],
      payments: [
        { id: 'p1', currency: 'GHS', amount: '300.00', status: 'completed' },
      ],
      summary: {
        byCurrency: [
          {
            currency: 'GHS',
            totalInvoiced: '960.00',
            totalPaid: '310.00',
            totalOutstanding: '650.00',
          },
          {
            currency: 'USD',
            totalInvoiced: '120.00',
            totalPaid: '20.00',
            totalOutstanding: '100.00',
          },
        ],
      },
    },
    meta: {
      asOf: '2026-11-12T06:00:00.000Z',
      cohortId: COHORT,
      sourceVersion: VERSION,
      currencies: ['GHS', 'USD'],
      coverage: { capped: false, estimated: false },
      authorization: { scope: 'school' },
    },
  };
}

const refusal = (fn: () => unknown): ErrorCode | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as DomainException).code;
  }
  return undefined;
};

function walk(currency?: string, limit = 2) {
  const s = snapshot();
  const rows: unknown[] = [];
  const totals: string[] = [];
  let after: string | undefined;
  for (;;) {
    const page = pageStatementCohort(s, {
      kind: 'invoices',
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

describe('BP-STATEMENT-VIEW-001 FR-033 a statement is a scoped multi-currency view whose pages and export agree by currency', () => {
  it('BP-STATEMENT-VIEW-001 FR-033: the cohort identity is order independent and changes with membership or authorization', () => {
    const base = {
      tenantId: 't',
      studentId: 's',
      authorization: {
        scope: 'school' as const,
        organizationIds: ['o2', 'o1'],
      },
      invoiceIds: ['i2', 'i1'],
      paymentIds: ['p1'],
    };
    const id = statementCohortId(base);
    expect(
      statementCohortId({
        ...base,
        authorization: { scope: 'school', organizationIds: ['o1', 'o2'] },
        invoiceIds: ['i1', 'i2'],
      }),
    ).toBe(id);
    expect(statementCohortId({ ...base, invoiceIds: ['i1'] })).not.toBe(id);
    expect(
      statementCohortId({
        ...base,
        authorization: { scope: 'tenant', organizationIds: [] },
      }),
    ).not.toBe(id);
  });

  it('BP-STATEMENT-VIEW-001 FR-033: currencies are never summed and every page, the filtered view and the export agree exactly by currency', () => {
    const { rows, totals } = walk(undefined, 2);
    expect(rows).toHaveLength(5);
    expect(new Set(totals).size).toBe(1);
    const exported = exportStatementCohort(snapshot(), {
      cohortId: COHORT,
      sourceVersion: VERSION,
    });
    expect(JSON.stringify(exported.totals)).toBe(totals[0]);
    expect(exported.data.invoices).toEqual(rows);
    const first = pageStatementCohort(snapshot(), { kind: 'invoices' });
    expect(first.totals.map((g) => g.currency)).toEqual(['GHS', 'USD']);
    expect(first).not.toHaveProperty('total');
    expect(first.meta).toMatchObject({
      coverage: { capped: false, estimated: false },
      authorization: { scope: 'school' },
      sourceVersion: VERSION,
    });
    const usd = walk('USD', 1);
    expect(
      exportStatementCohort(snapshot(), { currency: 'USD', cohortId: COHORT })
        .totals,
    ).toEqual([
      {
        currency: 'USD',
        totalInvoiced: '120.00',
        totalPaid: '20.00',
        totalOutstanding: '100.00',
      },
    ]);
    expect(usd.rows).toHaveLength(2);
  });

  it('BP-STATEMENT-VIEW-001 FR-033: totals drawn from a different cohort and a stale cohort walk are refused', () => {
    const s = snapshot();
    expect(
      refusal(() =>
        assertRowsMatchCurrencyTotals(
          s.data.invoices as never,
          s.data.summary.byCurrency,
        ),
      ),
    ).toBeUndefined();
    const drift = s.data.summary.byCurrency.map((g) =>
      g.currency === 'GHS' ? { ...g, totalInvoiced: '961.00' } : g,
    );
    expect(
      refusal(() =>
        assertRowsMatchCurrencyTotals(s.data.invoices as never, drift),
      ),
    ).toBe(ErrorCode.INTERNAL_ERROR);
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
      pageStatementCohort(s, { kind: 'invoices', limit: 1000 }).page.limit,
    ).toBe(100);
  });
});
