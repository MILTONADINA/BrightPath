import { BadRequestException } from '@nestjs/common';
import { requireRefundIdempotencyKey } from './refund-idempotency.helper';

const PAYMENT_ID = '11111111-1111-4111-8111-111111111111';

describe('requireRefundIdempotencyKey', () => {
  it('accepts a payment-bound operation key', () => {
    expect(
      requireRefundIdempotencyKey(
        PAYMENT_ID,
        `refund:${PAYMENT_ID}:partial-refund-1`,
      ),
    ).toBe(`refund:${PAYMENT_ID}:partial-refund-1`);
  });

  it.each([
    undefined,
    '',
    'refund:22222222-2222-4222-8222-222222222222:partial-refund-1',
    `refund:${PAYMENT_ID}:short`,
    `refund:${PAYMENT_ID}:bad key value`,
  ])('rejects an invalid key %s', (key) => {
    expect(() => requireRefundIdempotencyKey(PAYMENT_ID, key)).toThrow(
      BadRequestException,
    );
  });
});

