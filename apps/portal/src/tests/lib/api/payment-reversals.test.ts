/**
 * Tests for lib/api/financial/payment-reversals.ts (BP-PAYMENT-REVERSAL-001).
 *
 * Asserts the request goes to the payment-bound reversal route with the
 * payment-bound idempotency key, and that the client never sends an actor id.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { requestPaymentReversal } from '@/lib/api/financial/payment-reversals';

const PAYMENT_ID = '33333333-3333-4333-8333-333333333333';
const TOKEN = 'token-abc12345';

describe('requestPaymentReversal', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockPost.mockResolvedValue({ data: { id: 'r1', status: 'requested' } });
  });

  it('posts the trimmed reason to the payment reversal route with a payment-bound key', async () => {
    const result = await requestPaymentReversal(
      PAYMENT_ID,
      '  Cheque 004512 returned unpaid  ',
      TOKEN,
    );

    expect(result).toEqual({ id: 'r1', status: 'requested' });
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/finance/payments/${PAYMENT_ID}/reversals`);
    expect(body).toEqual({ reason: 'Cheque 004512 returned unpaid' });
    expect(config).toEqual({
      headers: { 'idempotency-key': `reversal:${PAYMENT_ID}:${TOKEN}` },
    });
  });

  it('never sends a client-supplied actor, tenant or approver id', async () => {
    await requestPaymentReversal(PAYMENT_ID, 'Mis-recorded', TOKEN);
    const [, body] = mockPost.mock.calls[0];
    expect(Object.keys(body)).toEqual(['reason']);
  });
});
