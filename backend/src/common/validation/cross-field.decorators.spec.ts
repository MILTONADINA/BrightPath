import { validateSync } from 'class-validator';

import {
  AMOUNT_WITH_CURRENCY_CONSTRAINT,
  AmountWithCurrency,
  MUTUALLY_EXCLUSIVE_CONSTRAINT,
  MutuallyExclusiveWith,
  REQUIRES_COMPANION_CONSTRAINT,
  RequiresCompanion,
} from './cross-field.decorators';

class Query {
  @MutuallyExclusiveWith(['cursor'])
  page?: number | string | null;

  cursor?: string;

  @RequiresCompanion(['to'])
  from?: string;

  to?: string;

  @AmountWithCurrency('currency')
  amount?: string;

  @AmountWithCurrency('amount')
  currency?: string;
}

const errorsOf = (fields: Partial<Query>) =>
  validateSync(Object.assign(new Query(), fields)).map((e) => ({
    property: e.property,
    constraints: e.constraints,
  }));

describe('cross-field decorators', () => {
  it('accepts an empty and a consistent object', () => {
    expect(errorsOf({})).toEqual([]);
    expect(
      errorsOf({
        page: 1,
        from: 'a',
        to: 'b',
        amount: '1.00',
        currency: 'KES',
      }),
    ).toEqual([]);
    // empty string and null count as absent
    expect(errorsOf({ page: '', cursor: 'c', from: null as never })).toEqual(
      [],
    );
  });

  it('refuses mutually exclusive fields together', () => {
    expect(errorsOf({ page: 2, cursor: 'c' })).toEqual([
      {
        property: 'page',
        constraints: {
          [MUTUALLY_EXCLUSIVE_CONSTRAINT]:
            'page cannot be combined with cursor',
        },
      },
    ]);
  });

  it('refuses an option without its companion', () => {
    expect(errorsOf({ from: 'a' })).toEqual([
      {
        property: 'from',
        constraints: { [REQUIRES_COMPANION_CONSTRAINT]: 'from requires to' },
      },
    ]);
  });

  it('refuses an amount without currency and a currency without amount', () => {
    expect(errorsOf({ amount: '5' })).toEqual([
      {
        property: 'amount',
        constraints: {
          [AMOUNT_WITH_CURRENCY_CONSTRAINT]:
            'amount and currency must be supplied together',
        },
      },
      {
        property: 'currency',
        constraints: {
          [AMOUNT_WITH_CURRENCY_CONSTRAINT]:
            'currency and amount must be supplied together',
        },
      },
    ]);
    expect(errorsOf({ currency: 'KES' }).map((e) => e.property)).toEqual([
      'amount',
      'currency',
    ]);
  });
});
