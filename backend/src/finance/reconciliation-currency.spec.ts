import {
  canonicalReconciliationCurrency,
  sameCurrencyWhere,
} from './reconciliation-currency';

describe('legacy reconciliation currency normalization', () => {
  it.each([
    [' kes ', 'KES'],
    ['usd', 'USD'],
    [null, 'KES'],
  ])('normalizes %p to %s', (raw, expected) => {
    expect(canonicalReconciliationCurrency(raw)).toBe(expected);
  });

  it('keeps database candidate matching case-insensitive during migration', () => {
    expect(sameCurrencyWhere(' usd ')).toEqual({
      currency: { equals: 'USD', mode: 'insensitive' },
    });
  });
});
