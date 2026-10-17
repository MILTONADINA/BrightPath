import { BadRequestException } from '@nestjs/common';
import { requireSubscriptionInvoiceResendKey } from './subscription-invoice-resend.helper';

const INVOICE_ID = '9d8b82fe-ddf0-4f29-a87b-e88a7d1407c4';

describe('requireSubscriptionInvoiceResendKey', () => {
  it('accepts the invoice-namespaced operation key', () => {
    const key = `subscription-invoice:${INVOICE_ID}:b3638391-a0e5-4d67-a9ca-bde42e48e942`;
    expect(requireSubscriptionInvoiceResendKey(INVOICE_ID, key)).toBe(key);
  });

  it.each([
    undefined,
    'short',
    'subscription-invoice:258d105d-6e8f-43f8-a509-ef6eb2a404f5:b3638391-a0e5-4d67-a9ca-bde42e48e942',
  ])('rejects a missing, malformed, or wrong-invoice key', (key) => {
    expect(() => requireSubscriptionInvoiceResendKey(INVOICE_ID, key)).toThrow(
      BadRequestException,
    );
  });
});
