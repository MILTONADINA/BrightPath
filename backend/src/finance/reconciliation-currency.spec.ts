import { sameCurrencyWhere } from './reconciliation-currency';

describe('sameCurrencyWhere legacy canonicalization', () => {
  it('matches lowercase KES rows and legacy null rows', () => {
    expect(sameCurrencyWhere(' kes ')).toEqual({
      OR: [
        { currency: { equals: 'KES', mode: 'insensitive' } },
        { currency: null },
      ],
    });
  });

  it('matches non-default currency case-insensitively without null rows', () => {
    expect(sameCurrencyWhere(' ngn ')).toEqual({
      currency: { equals: 'NGN', mode: 'insensitive' },
    });
  });
});
