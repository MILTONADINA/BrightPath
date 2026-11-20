import {
  currencyParityMismatches,
  stateCohortTotals,
  totalsByCurrency,
} from './cohort-totals.helper';

describe('FR-010 totals state cohort, currency and as-of; view and export agree per currency', () => {
  const asOf = new Date('2026-10-09T10:00:00.000Z');

  it('FR-010: sums with Decimal per currency and never adds across currencies', () => {
    const totals = totalsByCurrency([
      { currency: 'KES', amount: '0.10' },
      { currency: 'KES', amount: '0.20' },
      { currency: 'UGX', amount: '1500' },
    ]);
    expect(totals).toEqual([
      { currency: 'KES', amount: '0.3', row_count: 2 },
      { currency: 'UGX', amount: '1500', row_count: 1 },
    ]);
  });

  it('FR-010: refuses a row without an ISO 4217 currency rather than guessing', () => {
    expect(() =>
      totalsByCurrency([{ currency: 'kes', amount: '1' }]),
    ).toThrow();
  });

  it('FR-010: a statement names cohort, as-of and version; only SNAPSHOT claims completeness', () => {
    const live = stateCohortTotals({
      cohort: 'open invoices at school A',
      asOf,
      version: 'rule-3',
      consistency: 'LIVE_KEYSET',
      rows: [{ currency: 'KES', amount: '10' }],
    });
    expect(live).toMatchObject({
      cohort: 'open invoices at school A',
      as_of: asOf.toISOString(),
      version: 'rule-3',
      complete: false,
      empty: false,
    });
    const snap = stateCohortTotals({
      cohort: 'x',
      asOf,
      version: null,
      consistency: 'SNAPSHOT',
      rows: [],
    });
    expect(snap.complete).toBe(true);
  });

  it('FR-010: an empty authorized cohort is labelled empty, not zero-valued totals', () => {
    const s = stateCohortTotals({
      cohort: 'x',
      asOf,
      version: null,
      consistency: 'SNAPSHOT',
      rows: [],
    });
    expect(s.empty).toBe(true);
    expect(s.totals).toEqual([]);
  });

  it('BP-PAGE-COMPLETENESS-001 states the full authorized cohort, currency and as-of on a total and proves view/export parity that a page sum cannot fake', () => {
    const asOf = new Date('2026-10-09T10:00:00.000Z');
    const firstPageRows = [
      { currency: 'KES', amount: '60.10' },
      { currency: 'UGX', amount: '1000' },
    ];
    const wholeCohort = [
      { currency: 'USD', amount: '5' },
      ...firstPageRows,
      { currency: 'KES', amount: '40.20' },
    ];
    const statement = {
      cohort: 'authorized fee obligations at school A',
      asOf,
      version: 'rule-3',
      consistency: 'SNAPSHOT' as const,
    };
    const view = stateCohortTotals({ ...statement, rows: wholeCohort });
    expect(view).toMatchObject({
      cohort: 'authorized fee obligations at school A',
      as_of: asOf.toISOString(),
      version: 'rule-3',
      complete: true,
      empty: false,
    });
    // One total per currency, sorted, exact to the Decimal.
    expect(view.totals).toEqual([
      { currency: 'KES', amount: '100.3', row_count: 2 },
      { currency: 'UGX', amount: '1000', row_count: 1 },
      { currency: 'USD', amount: '5', row_count: 1 },
    ]);
    // Only a SNAPSHOT claims completeness; a live statement does not, and an
    // empty authorized cohort is labelled empty rather than zero-valued.
    const live = stateCohortTotals({
      ...statement,
      consistency: 'LIVE_KEYSET',
      rows: wholeCohort,
    });
    expect(live.complete).toBe(false);
    const none = stateCohortTotals({ ...statement, rows: [] });
    expect(none).toMatchObject({ empty: true, totals: [] });
    // A page sum is not a total: the same view restricted to page one disagrees
    // in exactly the currencies it truncates, so it can never pass as global.
    const pageOne = stateCohortTotals({ ...statement, rows: firstPageRows });
    expect(currencyParityMismatches(view.totals, pageOne.totals)).toEqual([
      'KES',
      'USD',
    ]);
    // The export of the same as-of cohort agrees exactly per currency.
    const exported = stateCohortTotals({ ...statement, rows: wholeCohort });
    expect(currencyParityMismatches(view.totals, exported.totals)).toEqual([]);
    expect(view).not.toHaveProperty('page_total');
    // A row-count disagreement alone is a mismatch even when amounts agree.
    const extraRow = totalsByCurrency([
      ...wholeCohort,
      { currency: 'USD', amount: '0' },
    ]);
    expect(currencyParityMismatches(view.totals, extraRow)).toEqual(['USD']);
  });

  it('FR-010: a filtered view and its export agree exactly per currency or the mismatch is named', () => {
    const view = totalsByCurrency([
      { currency: 'KES', amount: '100.50' },
      { currency: 'USD', amount: '3' },
    ]);
    expect(currencyParityMismatches(view, view)).toEqual([]);
    const dropped = totalsByCurrency([{ currency: 'KES', amount: '100.50' }]);
    expect(currencyParityMismatches(view, dropped)).toEqual(['USD']);
    const off = totalsByCurrency([
      { currency: 'KES', amount: '100.49' },
      { currency: 'USD', amount: '3' },
    ]);
    expect(currencyParityMismatches(view, off)).toEqual(['KES']);
  });
});
