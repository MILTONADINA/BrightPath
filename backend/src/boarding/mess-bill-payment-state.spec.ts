import { deriveMessBillPaymentStatus } from './mess-bill-payment-state';

describe('deriveMessBillPaymentStatus', () => {
  it('keeps a one-cent remainder beyond IEEE safe precision partial', () => {
    expect(
      deriveMessBillPaymentStatus('9007199254740992.01', '9007199254740992.00'),
    ).toBe('partial');
  });

  it('recognises exact decimal equality as paid', () => {
    expect(deriveMessBillPaymentStatus('0.30', '0.30')).toBe('paid');
  });
});
