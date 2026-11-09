import { afterEach, describe, expect, it } from 'vitest';
import { completeStripeRefundOperation, stripeRefundOperationId } from './stripe-refund-operation';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const storageKey = (paymentId: string, amount: string) =>
  `brightpath:stripe-refund:${paymentId}:${amount}`;

afterEach(() => {
  sessionStorage.clear();
});

describe('stripeRefundOperationId', () => {
  it('returns the same v4 idempotency key on retry of the same payment and amount', () => {
    const first = stripeRefundOperationId('pay_retry', '10.00');
    expect(first).toMatch(UUID_V4);
    expect(stripeRefundOperationId('pay_retry', '10.00')).toBe(first);
    completeStripeRefundOperation('pay_retry', '10.00');
  });

  it('issues a distinct key for a different amount on the same payment', () => {
    const a = stripeRefundOperationId('pay_amount', '10.00');
    const b = stripeRefundOperationId('pay_amount', '12.50');
    expect(a).not.toBe(b);
    completeStripeRefundOperation('pay_amount', '10.00');
    completeStripeRefundOperation('pay_amount', '12.50');
  });

  it('reuses a key that survived a reload via sessionStorage', () => {
    const stored = '6f1c2a3e-9b4d-4e5f-8a7b-1c2d3e4f5a6b';
    sessionStorage.setItem(storageKey('pay_reload', '3.00'), stored);
    expect(stripeRefundOperationId('pay_reload', '3.00')).toBe(stored);
    completeStripeRefundOperation('pay_reload', '3.00');
  });

  it('ignores a corrupt stored value and mints a fresh v4 key instead', () => {
    sessionStorage.setItem(storageKey('pay_corrupt', '4.00'), 'not-a-uuid');
    const id = stripeRefundOperationId('pay_corrupt', '4.00');
    expect(id).toMatch(UUID_V4);
    expect(id).not.toBe('not-a-uuid');
    completeStripeRefundOperation('pay_corrupt', '4.00');
  });
});

describe('completeStripeRefundOperation', () => {
  it('clears the key so the next refund attempt is a new operation', () => {
    const before = stripeRefundOperationId('pay_done', '7.00');
    completeStripeRefundOperation('pay_done', '7.00');
    expect(sessionStorage.getItem(storageKey('pay_done', '7.00'))).toBeNull();
    expect(stripeRefundOperationId('pay_done', '7.00')).not.toBe(before);
    completeStripeRefundOperation('pay_done', '7.00');
  });
});
