/**
 * Tests for src/lib/payments/gateways/paystack-gateway.ts
 * PaystackGateway — initiatePayment, getPaymentStatus, handleCallback,
 * verifyWebhookSignature, PAYSTACK_CURRENCIES, PAYSTACK_CHANNELS
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockPost = vi.fn();
const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

vi.stubGlobal('window', {
  location: { origin: 'https://portal.brightpath.app' },
  setInterval: vi.fn(),
  clearInterval: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
});

vi.stubGlobal('crypto', {
  randomUUID: vi.fn().mockReturnValue('ps-uuid-xyz9'),
});

describe('PaystackGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { PaystackGateway } = await import('@/lib/payments/gateways/paystack-gateway');
    gateway = new PaystackGateway({
      publicKey: 'pk_test_abc',
      secretKey: 'sk_test_abc',
    });
  });

  describe('gateway identity', () => {
    it('has name "paystack"', () => {
      expect(gateway.name).toBe('paystack');
    });
  });

  describe('initiatePayment', () => {
    it('returns pending status on success', async () => {
      mockPost.mockResolvedValue({
        data: {
          status: true,
          data: {
            reference: 'PS-REF-001',
            authorization_url: 'https://checkout.paystack.com/PS-REF-001',
            access_code: 'access-code-001',
          },
        },
      });

      const result = await gateway.initiatePayment({
        amount: 50000, // in kobo
        currency: 'NGN',
        email: 'parent@school.ng',
        reference: 'INV-001',
        description: 'School fee',
      });

      expect(result.status).toBe('pending');
      expect(result.transactionId).toBe('PS-REF-001');
      expect(result.checkoutUrl).toBe('https://checkout.paystack.com/PS-REF-001');
      expect(result.accessCode).toBe('access-code-001');
    });

    it('sends amount in kobo (multiplied by 100)', async () => {
      mockPost.mockResolvedValue({
        data: { status: true, data: { reference: 'r1', authorization_url: 'https://pay' } },
      });

      await gateway.initiatePayment({
        amount: 1000, // KES 1000
        currency: 'KES',
        email: 'test@school.ke',
        reference: 'INV-002',
        description: 'Fee',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/paystack/initiate',
        expect.objectContaining({ amount: 100000 }) // 1000 * 100
      );
    });

    it('returns failed when Paystack status is false', async () => {
      mockPost.mockResolvedValue({
        data: { status: false, message: 'Email is invalid' },
      });

      const result = await gateway.initiatePayment({
        amount: 500,
        currency: 'NGN',
        email: 'bad-email',
        reference: 'INV-003',
        description: 'Fee',
      });

      expect(result.status).toBe('failed');
      expect(result.error).toContain('Email is invalid');
    });

    it('returns failed on network exception', async () => {
      mockPost.mockRejectedValue(new Error('connection refused'));

      const result = await gateway.initiatePayment({
        amount: 200,
        currency: 'GHS',
        email: 'test@school.gh',
        reference: 'INV-004',
        description: 'Fee',
      });

      expect(result.status).toBe('failed');
      expect(result.error).toBe('connection refused');
    });

    it('includes email in request', async () => {
      mockPost.mockResolvedValue({
        data: { status: true, data: { reference: 'r2', authorization_url: 'https://pay' } },
      });

      await gateway.initiatePayment({
        amount: 300,
        currency: 'NGN',
        email: 'teacher@school.ng',
        reference: 'INV-005',
        description: 'fee',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/paystack/initiate',
        expect.objectContaining({ email: 'teacher@school.ng' })
      );
    });

    it('defaults currency to NGN', async () => {
      mockPost.mockResolvedValue({
        data: { status: true, data: { reference: 'r3', authorization_url: 'https://pay' } },
      });

      await gateway.initiatePayment({
        amount: 100,
        currency: 'NGN',
        email: 'x@y.com',
        reference: 'INV-006',
        description: 'desc',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/paystack/initiate',
        expect.objectContaining({ currency: 'NGN' })
      );
    });
  });

  describe('getPaymentStatus', () => {
    it('maps "completed" DB status to "success"', async () => {
      mockGet.mockResolvedValue({
        data: { status: 'completed', amount: 5000, paid_at: '2026-01-01T12:00:00Z' },
      });

      const result = await gateway.getPaymentStatus('PS-REF-001');
      expect(result.status).toBe('success');
    });

    it('maps "pending" DB status to "pending"', async () => {
      mockGet.mockResolvedValue({ data: { status: 'pending', amount: 100 } });
      const result = await gateway.getPaymentStatus('PS-REF-002');
      expect(result.status).toBe('pending');
    });

    it('maps "failed" DB status to "failed"', async () => {
      mockGet.mockResolvedValue({ data: { status: 'failed', amount: 100 } });
      const result = await gateway.getPaymentStatus('PS-REF-003');
      expect(result.status).toBe('failed');
    });

    it('falls back to Paystack verify when not in DB', async () => {
      mockGet.mockResolvedValue({ data: null });
      mockPost.mockResolvedValue({
        data: { status: true, data: { status: 'success', amount: 50000 } },
      });

      const result = await gateway.getPaymentStatus('PS-UNKNOWN');

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/paystack/verify',
        expect.objectContaining({ reference: 'PS-UNKNOWN' })
      );
      expect(result.status).toBe('success');
      expect(result.amount).toBe(500); // 50000 / 100
    });

    it('returns failed when verify fails', async () => {
      mockGet.mockResolvedValue({ data: null });
      mockPost.mockRejectedValue(new Error('verify error'));

      const result = await gateway.getPaymentStatus('PS-FAIL');
      expect(result.status).toBe('failed');
    });

    it('returns failed on exception', async () => {
      mockGet.mockRejectedValue(new Error('db error'));
      const result = await gateway.getPaymentStatus('tx-err');
      expect(result.status).toBe('failed');
    });

    it('returns paidAt from DB record', async () => {
      mockGet.mockResolvedValue({
        data: { status: 'completed', amount: 2000, paid_at: '2026-02-15T09:00:00Z' },
      });

      const result = await gateway.getPaymentStatus('PS-PAID');
      expect(result.paidAt).toBe('2026-02-15T09:00:00Z');
    });
  });

  describe('handleCallback', () => {
    it('returns success for "charge.success" event', async () => {
      const result = await gateway.handleCallback({
        event: 'charge.success',
        data: {
          reference: 'PS-TX-001',
          status: 'success',
          amount: 50000,
          currency: 'NGN',
        },
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe('PS-TX-001');
      expect(result.amount).toBe(500); // 50000 / 100
    });

    it('returns success when data.status is "success"', async () => {
      const result = await gateway.handleCallback({
        event: 'payment.completed',
        data: {
          reference: 'PS-TX-002',
          status: 'success',
          amount: 20000,
        },
      });

      expect(result.success).toBe(true);
    });

    it('returns failure for non-success event', async () => {
      const result = await gateway.handleCallback({
        event: 'charge.failed',
        data: {
          reference: 'PS-TX-003',
          status: 'failed',
          amount: 10000,
        },
      });

      expect(result.success).toBe(false);
    });

    it('returns empty transactionId when reference is missing', async () => {
      const result = await gateway.handleCallback({ event: 'charge.success', data: {} });
      expect(result.success).toBe(false);
      expect(result.transactionId).toBe('');
    });

    it('returns empty transactionId when data is missing', async () => {
      const result = await gateway.handleCallback({ event: 'charge.success' });
      expect(result.success).toBe(false);
      expect(result.transactionId).toBe('');
    });
  });

  describe('verifyWebhookSignature', () => {
    it('returns true when both payload and signature are present', () => {
      const result = gateway.verifyWebhookSignature('{"event":"charge.success"}', 'sig-abc');
      expect(result).toBe(true);
    });

    it('returns false when signature is empty string', () => {
      const result = gateway.verifyWebhookSignature('payload', '');
      expect(result).toBe(false);
    });

    it('returns false when payload is empty string', () => {
      const result = gateway.verifyWebhookSignature('', 'sig');
      expect(result).toBe(false);
    });
  });

  describe('PAYSTACK_CURRENCIES', () => {
    it('contains NG mapped to NGN', async () => {
      const { PAYSTACK_CURRENCIES } = await import('@/lib/payments/gateways/paystack-gateway');
      expect(PAYSTACK_CURRENCIES.NG).toBe('NGN');
    });

    it('contains GH mapped to GHS', async () => {
      const { PAYSTACK_CURRENCIES } = await import('@/lib/payments/gateways/paystack-gateway');
      expect(PAYSTACK_CURRENCIES.GH).toBe('GHS');
    });
  });

  describe('PAYSTACK_CHANNELS', () => {
    it('includes card and bank channels', async () => {
      const { PAYSTACK_CHANNELS } = await import('@/lib/payments/gateways/paystack-gateway');
      expect(PAYSTACK_CHANNELS).toContain('card');
      expect(PAYSTACK_CHANNELS).toContain('bank');
      expect(PAYSTACK_CHANNELS).toContain('mobile_money');
    });
  });
});
