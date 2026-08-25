/**
 * Tests for src/lib/payments/gateways/stripe-gateway.ts
 * StripeGateway — initiatePayment, checkStatus, refund
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockPost = vi.fn();
const mockGet = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

describe('StripeGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { StripeGateway } = await import('@/lib/payments/gateways/stripe-gateway');
    gateway = new StripeGateway();
  });

  describe('initiatePayment', () => {
    it('returns success with pending status and client_secret', async () => {
      mockPost.mockResolvedValue({
        data: {
          payment_intent_id: 'pi_test_001',
          client_secret: 'pi_test_001_secret_abc',
          simulation: false,
        },
      });

      const result = await gateway.initiatePayment({
        amount: 5000,
        currency: 'usd',
        email: 'admin@school.org',
        reference: 'INV-001',
        description: 'Annual fees',
        metadata: { studentId: 'stu-1', invoiceId: 'inv-1' },
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('pending');
      expect(result.transactionId).toBe('pi_test_001');
      expect(result.providerReference).toBe('pi_test_001');
      expect(result.requiresAction).toBe(true);
      expect(result.actionUrl).toBe('pi_test_001_secret_abc');
    });

    it('calls /payments/stripe/create-intent endpoint', async () => {
      mockPost.mockResolvedValue({
        data: { payment_intent_id: 'pi_002', client_secret: 'secret_002' },
      });

      await gateway.initiatePayment({
        amount: 1000,
        currency: 'kes',
        reference: 'INV-002',
        description: 'Fee',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/finance/stripe/create-intent',
        // INV-MONEY-002: StripeIntentDto.amount is @IsExactMoney.
        expect.objectContaining({ amount: '1000.00', currency: 'kes' })
      );
    });

    it('includes invoice_id when metadata.invoiceId provided', async () => {
      mockPost.mockResolvedValue({
        data: { payment_intent_id: 'pi_003', client_secret: 's3' },
      });

      await gateway.initiatePayment({
        amount: 200,
        currency: 'usd',
        reference: 'INV-003',
        description: 'Fee',
        metadata: { invoiceId: 'inv-xyz' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/finance/stripe/create-intent',
        expect.objectContaining({ invoice_id: 'inv-xyz' })
      );
    });

    it('defaults currency to "usd"', async () => {
      mockPost.mockResolvedValue({
        data: { payment_intent_id: 'pi_004', client_secret: 's4' },
      });

      await gateway.initiatePayment({
        amount: 300,
        currency: '', // empty, should default
        reference: 'INV-004',
        description: 'Fee',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/finance/stripe/create-intent',
        expect.objectContaining({ currency: 'usd' })
      );
    });

    it('includes simulation message when simulation flag is set', async () => {
      mockPost.mockResolvedValue({
        data: { payment_intent_id: 'pi_005', client_secret: 's5', simulation: true },
      });

      const result = await gateway.initiatePayment({
        amount: 100,
        currency: 'usd',
        reference: 'INV-005',
        description: 'Test',
      });

      expect(result.message).toContain('simulated');
    });

    it('returns failure on API error', async () => {
      mockPost.mockRejectedValue(new Error('Stripe API error'));

      const result = await gateway.initiatePayment({
        amount: 500,
        currency: 'usd',
        reference: 'INV-006',
        description: 'Fee',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.message).toBe('Stripe API error');
    });
  });

  describe('checkStatus', () => {
    it('returns status from DB payment record', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p1',
          status: 'completed',
          amount: 5000,
          payment_reference: 'pi_test_001',
          updated_at: '2026-01-01T12:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p1');

      expect(result.transactionId).toBe('p1');
      expect(result.status).toBe('completed');
      expect(result.amount).toBe(5000);
      expect(result.currency).toBe('USD');
      expect(result.providerReference).toBe('pi_test_001');
    });

    it('sets paidAt when status is completed', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p2',
          status: 'completed',
          amount: 3000,
          payment_reference: 'pi_002',
          updated_at: '2026-01-02T10:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p2');
      expect(result.paidAt).toBeInstanceOf(Date);
    });

    it('paidAt is undefined for non-completed status', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p3',
          status: 'pending',
          amount: 1000,
          payment_reference: null,
          updated_at: '2026-01-03T08:00:00Z',
        },
      });

      const result = await gateway.checkStatus('p3');
      expect(result.paidAt).toBeUndefined();
    });

    it('falls back to /payments/by-reference/:id when primary lookup returns null', async () => {
      mockGet
        .mockResolvedValueOnce({ data: null }) // primary lookup
        .mockResolvedValueOnce({              // reference lookup
          data: {
            id: 'db-p-001',
            status: 'completed',
            amount: 8000,
            payment_reference: 'pi_ref_001',
            updated_at: '2026-01-01T00:00:00Z',
          },
        });

      const result = await gateway.checkStatus('pi_ref_001');

      expect(mockGet).toHaveBeenNthCalledWith(2, '/payments/by-reference/pi_ref_001');
      expect(result.transactionId).toBe('db-p-001');
    });

    it('throws when both lookups return null', async () => {
      mockGet
        .mockResolvedValueOnce({ data: null })
        .mockResolvedValueOnce({ data: null });

      await expect(gateway.checkStatus('totally-unknown')).rejects.toThrow('Payment not found');
    });
  });

  describe('refund', () => {
    it('returns success via refund endpoint', async () => {
      // First get: get payment record
      mockGet.mockResolvedValue({
        data: {
          id: 'p1',
          amount: 5000,
          payment_reference: 'pi_test_001',
          metadata: null,
          status: 'completed',
        },
      });

      mockPost.mockResolvedValue({
        data: { success: true, refund_id: 'ref_001', status: 'completed' },
      });

      const result = await gateway.refund('p1');

      expect(result.success).toBe(true);
      expect(result.refundId).toBe('ref_001');
      expect(result.amount).toBe('5000.00');
      expect(result.status).toBe('completed');
    });

    it('refunds partial amount when specified', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p2',
          amount: 5000,
          payment_reference: 'pi_test_002',
          metadata: null,
          status: 'completed',
        },
      });

      mockPost.mockResolvedValue({
        data: { success: true, refund_id: 'ref_002', status: 'completed' },
      });

      const result = await gateway.refund('p2', 2500);

      expect(result.amount).toBe('2500.00');
      expect(mockPost).toHaveBeenCalledWith(
        '/payments/stripe/refund',
        // INV-MONEY-002: StripeRefundDto.amount is an exact decimal string.
        expect.objectContaining({ amount: '2500.00' }),
        {
          headers: {
            'Idempotency-Key': expect.stringMatching(
              /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
            ),
          },
        },
      );
    });

    it('reports an accepted asynchronous refund as pending, not completed', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p-pending-731',
          amount: 1000,
          payment_reference: 'pi_pending_731',
          metadata: null,
          status: 'completed',
        },
      });
      mockPost.mockResolvedValue({
        data: {
          success: true,
          refund_id: 're_pending_731',
          status: 'pending',
        },
      });

      const result = await gateway.refund('p-pending-731', 731.25);

      expect(result).toEqual({
        success: true,
        refundId: 're_pending_731',
        amount: '731.25',
        status: 'pending',
      });
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('preserves a provider-declined refund as failed instead of opening a manual request', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p-failed-419',
          amount: 1000,
          payment_reference: 'pi_failed_419',
          metadata: null,
          status: 'completed',
        },
      });
      mockPost.mockResolvedValue({
        data: {
          success: false,
          refund_id: 're_failed_419',
          status: 'failed',
          failure_reason: 'lost_or_stolen_card',
        },
      });

      const result = await gateway.refund('p-failed-419', 419.87);

      expect(result).toEqual({
        success: false,
        refundId: 're_failed_419',
        amount: '419.87',
        status: 'failed',
      });
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('keeps an ambiguous network outcome pending without writing a competing manual state', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p3',
          amount: 3000,
          payment_reference: 'pi_test_003',
          metadata: {},
          status: 'completed',
        },
      });

      mockPost.mockRejectedValue(new Error('endpoint not found'));
      const result = await gateway.refund('p3');

      expect(mockPatch).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
      expect(result.status).toBe('pending');
      expect(result.refundId).toMatch(/^refund_operation_[0-9a-f-]{36}$/i);
    });

    it('returns failure when payment not found', async () => {
      mockGet.mockResolvedValue({ data: null });

      const result = await gateway.refund('nonexistent');

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.refundId).toBe('');
    });

    it('returns a definitive client error as failed without a manual ledger fallback', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p5',
          amount: 1000,
          payment_reference: 'pi_test_005',
          metadata: null,
          status: 'completed',
        },
      });

      mockPost.mockRejectedValue({ response: { status: 400 } });

      const result = await gateway.refund('p5');

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.amount).toBe('0.00');
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('reuses one logical operation after a lost response, then rotates it for a distinct equal refund', async () => {
      mockGet.mockResolvedValue({
        data: {
          id: 'p-retry-6137',
          amount: 1000,
          payment_reference: 'pi_retry_6137',
          metadata: null,
          status: 'completed',
        },
      });
      mockPost
        .mockRejectedValueOnce(new Error('connection reset after provider commit'))
        .mockResolvedValueOnce({
          data: {
            success: true,
            refund_id: 're_original_6137',
            status: 'completed',
          },
        })
        .mockResolvedValueOnce({
          data: {
            success: true,
            refund_id: 're_distinct_6137',
            status: 'completed',
          },
        });

      const ambiguous = await gateway.refund('p-retry-6137', 61.37);
      const retry = await gateway.refund('p-retry-6137', 61.37);
      const distinct = await gateway.refund('p-retry-6137', 61.37);

      const keys = mockPost.mock.calls.map(
        (call) => call[2].headers['Idempotency-Key'],
      );
      expect(ambiguous).toMatchObject({ amount: '61.37', status: 'pending' });
      expect(retry).toMatchObject({
        refundId: 're_original_6137',
        amount: '61.37',
        status: 'completed',
      });
      expect(distinct).toMatchObject({
        refundId: 're_distinct_6137',
        amount: '61.37',
        status: 'completed',
      });
      expect(keys[0]).toBe(keys[1]);
      expect(keys[2]).not.toBe(keys[1]);
    });
  });
});
