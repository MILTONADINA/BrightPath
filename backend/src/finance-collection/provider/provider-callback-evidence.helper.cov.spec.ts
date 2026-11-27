import { Prisma } from '@prisma/client';
import { classifyEvidence } from './provider-callback-evidence.helper';

const admission = { merchant_account_ref: 'acct-1' };
const intent = {
  reserved_amount: new Prisma.Decimal('10.00'),
  currency: 'ZMW',
};
const event = {
  account_ref: 'acct-1',
  status: 'succeeded',
  amount: '10.00',
  currency: 'ZMW',
};

describe('classifyEvidence', () => {
  it('rejects an event for a different merchant account', () => {
    expect(
      classifyEvidence(
        { ...event, account_ref: 'other' } as never,
        admission as never,
        intent as never,
      ),
    ).toBe('account_mismatch');
  });

  it('rejects a succeeded event whose amount is not the reserved amount', () => {
    expect(
      classifyEvidence(
        { ...event, amount: '9.00' } as never,
        admission as never,
        intent as never,
      ),
    ).toBe('amount_mismatch');
    expect(
      classifyEvidence(
        { ...event, amount: null } as never,
        admission as never,
        intent as never,
      ),
    ).toBe('amount_mismatch');
  });
});
