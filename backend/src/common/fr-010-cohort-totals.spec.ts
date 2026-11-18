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
    expect(() => totalsByCurrency([{ currency: 'kes', amount: '1' }])).toThrow();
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
