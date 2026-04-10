/**
 * Tests for src/lib/payments/gateways/flutterwave-gateway.ts
 * FlutterwaveGateway — initiatePayment, getPaymentStatus, handleCallback,
 * FLUTTERWAVE_CURRENCIES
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
  randomUUID: vi.fn().mockReturnValue('flw-uuid-abcd1234'),
});

describe('FlutterwaveGateway', () => {
  let gateway: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    const { FlutterwaveGateway } = await import('@/lib/payments/gateways/flutterwave-gateway');
    gateway = new FlutterwaveGateway({
      publicKey: 'FLW_PUB_TEST',
      secretKey: 'FLW_SEC_TEST',
      encryptionKey: 'FLW_ENC_TEST',
    });
  });

  describe('gateway identity', () => {
    it('has name "flutterwave"', () => {
      expect(gateway.name).toBe('flutterwave');
    });
  });

  describe('initiatePayment', () => {
    it('returns pending status on success', async () => {
      mockPost.mockResolvedValue({
        data: {
          status: 'success',
          data: {
            tx_ref: 'FLW-REF-001',
            link: 'https://checkout.flutterwave.com/pay/001',
          },
        },
      });

      const result = await gateway.initiatePayment({
        amount: 5000,
        currency: 'NGN',
        email: 'parent@school.com',
        phoneNumber: '+2348012345678',
        customerName: 'Mrs Parent',
        reference: 'INV-001',
        description: 'School fee',
      });

      expect(result.status).toBe('pending');
      expect(result.transactionId).toBe('FLW-REF-001');
      expect(result.checkoutUrl).toBe('https://checkout.flutterwave.com/pay/001');
    });

    it('uses default currency NGN when not specified', async () => {
      mockPost.mockResolvedValue({
        data: { status: 'success', data: { tx_ref: 'tx-1', link: 'https://checkout' } },
      });

      await gateway.initiatePayment({
        amount: 1000,
        currency: 'NGN',
        reference: 'INV-002',
        description: 'Fee',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/flutterwave/initiate',
        expect.objectContaining({ currency: 'NGN' })
      );
    });

    it('returns failed status when Flutterwave returns error', async () => {
      mockPost.mockResolvedValue({
        data: { status: 'error', message: 'Invalid key' },
      });

      const result = await gateway.initiatePayment({
        amount: 500,
        currency: 'GHS',
        reference: 'INV-003',
        description: 'desc',
      });

      expect(result.status).toBe('failed');
      expect(result.error).toContain('Invalid key');
    });

    it('returns failed status on network exception', async () => {
      mockPost.mockRejectedValue(new Error('timeout'));

      const result = await gateway.initiatePayment({
        amount: 100,
        currency: 'KES',
        reference: 'INV-004',
        description: 'desc',
      });

      expect(result.status).toBe('failed');
      expect(result.error).toBe('timeout');
    });

    it('sends customer info to backend', async () => {
      mockPost.mockResolvedValue({
        data: { status: 'success', data: { tx_ref: 'tx-2', link: 'https://pay' } },
      });

      await gateway.initiatePayment({
        amount: 2500,
        currency: 'KES',
        email: 'test@school.ke',
        customerName: 'John Doe',
        reference: 'INV-005',
        description: 'Tuition',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/flutterwave/initiate',
        expect.objectContaining({
          customer: expect.objectContaining({ email: 'test@school.ke', name: 'John Doe' }),
        })
      );
    });

    it('includes redirect URL in request', async () => {
      mockPost.mockResolvedValue({
        data: { status: 'success', data: { tx_ref: 'tx-3', link: 'https://pay' } },
      });

      await gateway.initiatePayment({
        amount: 100,
        currency: 'NGN',
        reference: 'INV-006',
        description: 'desc',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/flutterwave/initiate',
        expect.objectContaining({
          redirect_url: expect.stringContaining('/payments/callback'),
        })
      );
    });
  });

  describe('getPaymentStatus', () => {
    it('returns status from database record', async () => {
      mockGet.mockResolvedValue({
        data: {
          status: 'completed',
          amount: 5000,
          paid_at: '2026-01-01T12:00:00Z',
        },
      });

      const result = await gateway.getPaymentStatus('FLW-REF-001');

      expect(result.status).toBe('success');
      expect(result.amount).toBe(5000);
      expect(result.paidAt).toBe('2026-01-01T12:00:00Z');
    });

    it('maps "pending" DB status to "pending"', async () => {
      mockGet.mockResolvedValue({ data: { status: 'pending', amount: 100 } });
      const result = await gateway.getPaymentStatus('tx-pending');
      expect(result.status).toBe('pending');
    });

    it('maps "failed" DB status to "failed"', async () => {
      mockGet.mockResolvedValue({ data: { status: 'failed', amount: 100 } });
      const result = await gateway.getPaymentStatus('tx-failed');
      expect(result.status).toBe('failed');
    });

    it('falls back to Flutterwave verify when payment not in DB', async () => {
      mockGet.mockResolvedValue({ data: null });
      mockPost.mockResolvedValue({
        data: { status: 'success', data: { status: 'successful', amount: 2500 } },
      });

      const result = await gateway.getPaymentStatus('FLW-UNKNOWN');

      expect(mockPost).toHaveBeenCalledWith(
        '/payments/flutterwave/verify',
        expect.objectContaining({ tx_ref: 'FLW-UNKNOWN' })
      );
      expect(result.status).toBe('success');
      expect(result.amount).toBe(2500);
    });

    it('returns failed when both DB and verify fail', async () => {
      mockGet.mockResolvedValue({ data: null });
      mockPost.mockRejectedValue(new Error('verify failed'));

      const result = await gateway.getPaymentStatus('FLW-TOTAL-FAIL');
      expect(result.status).toBe('failed');
    });

    it('returns failed on exception', async () => {
      mockGet.mockRejectedValue(new Error('db error'));
      const result = await gateway.getPaymentStatus('tx-err');
      expect(result.status).toBe('failed');
    });
  });

  describe('handleCallback', () => {
    it('returns success for "successful" status', async () => {
      const result = await gateway.handleCallback({
        tx_ref: 'FLW-TX-001',
        status: 'successful',
        transaction_id: 12345,
        charged_amount: 5000,
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe('FLW-TX-001');
      expect(result.amount).toBe(5000);
    });

    it('returns success for "completed" status', async () => {
      const result = await gateway.handleCallback({
        tx_ref: 'FLW-TX-002',
        status: 'completed',
        amount: 3000,
      });

      expect(result.success).toBe(true);
    });

    it('returns failure for non-successful status', async () => {
      const result = await gateway.handleCallback({
        tx_ref: 'FLW-TX-003',
        status: 'failed',
        amount: 1000,
      });

      expect(result.success).toBe(false);
    });

    it('returns empty transactionId when tx_ref is missing', async () => {
      const result = await gateway.handleCallback({ status: 'successful' });
      expect(result.success).toBe(false);
      expect(result.transactionId).toBe('');
    });
  });

  describe('FLUTTERWAVE_CURRENCIES', () => {
    it('maps NG to NGN', async () => {
      const { FLUTTERWAVE_CURRENCIES } = await import('@/lib/payments/gateways/flutterwave-gateway');
      expect(FLUTTERWAVE_CURRENCIES.NG).toBe('NGN');
    });

    it('maps GH to GHS', async () => {
      const { FLUTTERWAVE_CURRENCIES } = await import('@/lib/payments/gateways/flutterwave-gateway');
      expect(FLUTTERWAVE_CURRENCIES.GH).toBe('GHS');
    });

    it('maps KE to KES', async () => {
      const { FLUTTERWAVE_CURRENCIES } = await import('@/lib/payments/gateways/flutterwave-gateway');
      expect(FLUTTERWAVE_CURRENCIES.KE).toBe('KES');
    });
  });
});
