import { buildStripeRefundRequest } from './stripe-refund.util';

describe('buildStripeRefundRequest idempotency', () => {
  const paymentId = '11111111-1111-4111-8111-111111111111';
  const intentId = 'pi_equal_partials';

  it('uses distinct Stripe keys for distinct equal-amount refund operations', () => {
    const first = buildStripeRefundRequest(
      paymentId,
      intentId,
      20,
      'USD',
      '22222222-2222-4222-8222-222222222222',
    );
    const second = buildStripeRefundRequest(
      paymentId,
      intentId,
      20,
      'USD',
      '33333333-3333-4333-8333-333333333333',
    );

    expect(first.body).toBe(second.body);
    expect(first.idempotencyKey).not.toBe(second.idempotencyKey);
  });

  it('keeps the Stripe key stable when one refund operation is retried', () => {
    const operationId = '22222222-2222-4222-8222-222222222222';
    const first = buildStripeRefundRequest(
      paymentId,
      intentId,
      20,
      'USD',
      operationId,
    );
    const retry = buildStripeRefundRequest(
      paymentId,
      intentId,
      20,
      'USD',
      operationId,
    );

    expect(retry).toEqual(first);
  });
});
