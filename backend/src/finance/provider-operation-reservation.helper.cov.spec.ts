import { reserveEntitlementBeforeDispatch } from './provider-operation-reservation.helper';

describe('entitlement reservation amount', () => {
  it('denies a money operation whose amount or currency was not stored', async () => {
    const verdict = await reserveEntitlementBeforeDispatch(
      {} as never,
      {} as never,
      { operation: 'PAYOUT', amount_minor: null, currency: 'KES' } as never,
      {} as never,
    );
    expect(verdict).toEqual({
      outcome: 'deny',
      reason: 'obligation_amount_unreadable',
    });
  });
});
