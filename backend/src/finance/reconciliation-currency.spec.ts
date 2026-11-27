import {
  canonicalReconciliationCurrency,
  sameCurrencyWhere,
} from './reconciliation-currency';

describe('legacy reconciliation currency normalization', () => {
  it.each([
    [' kes ', 'KES'],
    ['usd', 'USD'],
  ])('normalizes %p to %s', (raw, expected) => {
    expect(canonicalReconciliationCurrency(raw)).toBe(expected);
  });

  // FR-009 (BP-GLOBAL-AC-006): no compiled-in currency; an unrecorded unit is
  // refused with FINANCE.CURRENCY.UNRESOLVED instead of folding into KES.
  it.each([null, undefined, '', 'XYZ'])(
    'refuses an unresolved currency %p',
    (raw) => {
      expect(() => canonicalReconciliationCurrency(raw)).toThrow(
        expect.objectContaining({
          code: 'FINANCE.CURRENCY.UNRESOLVED',
          details: { source: 'reconciliation record' },
        }),
      );
    },
  );

  it('keeps database candidate matching case-insensitive during migration', () => {
    expect(sameCurrencyWhere(' usd ')).toEqual({
      currency: { equals: 'USD', mode: 'insensitive' },
    });
  });

  it('refuses to build a candidate predicate for a payment with no currency', () => {
    expect(() => sameCurrencyWhere(null)).toThrow(
      expect.objectContaining({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        details: { source: 'payment' },
      }),
    );
  });
});
