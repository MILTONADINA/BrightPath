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

    expect(first?.body).toBe(second?.body);
    expect(first?.idempotencyKey).not.toBe(second?.idempotencyKey);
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

  it('rejects a fractional refund in a zero-decimal currency instead of rounding it', () => {
    expect(
      buildStripeRefundRequest(
        paymentId,
        'pi_ugx_fraction',
        1.5,
        'UGX',
        '44444444-4444-4444-8444-444444444444',
      ),
    ).toBeNull();
  });

  it('preserves exact whole-unit UGX and cent-denominated USD refunds', () => {
    const ugx = buildStripeRefundRequest(
      paymentId,
      'pi_ugx_whole',
      37,
      'UGX',
      '55555555-5555-4555-8555-555555555555',
    );
    const usd = buildStripeRefundRequest(
      paymentId,
      'pi_usd_cents',
      19.73,
      'USD',
      '66666666-6666-4666-8666-666666666666',
    );

    expect(ugx && new URLSearchParams(ugx.body).get('amount')).toBe('3700');
    expect(usd && new URLSearchParams(usd.body).get('amount')).toBe('1973');
  });

  it('preserves exact KES and USD provider refund units', () => {
    const kes = buildStripeRefundRequest(
      paymentId,
      'pi_kes_5000',
      5_000,
      'KES',
      '77777777-7777-4777-8777-777777777777',
    );
    const usd = buildStripeRefundRequest(
      paymentId,
      'pi_usd_5000',
      50,
      'USD',
      '88888888-8888-4888-8888-888888888888',
    );

    expect(kes && new URLSearchParams(kes.body).get('amount')).toBe('500000');
    expect(usd && new URLSearchParams(usd.body).get('amount')).toBe('5000');
  });
});
