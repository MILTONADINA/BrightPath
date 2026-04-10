/**
 * Tests for src/lib/payments/airtel.ts
 * validateAirtelPhone, initiateAirtelPayment, checkAirtelPaymentStatus
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockAxiosPost = vi.fn();
const mockAxiosGet = vi.fn();

vi.mock('axios', () => ({
  default: {
    post: (...args: unknown[]) => mockAxiosPost(...args),
    get: (...args: unknown[]) => mockAxiosGet(...args),
  },
}));

describe('Airtel Money Utilities', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('validateAirtelPhone', () => {
    it('accepts a clean 9-digit phone', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('712345678')).toBe(true);
    });

    it('accepts a 10-digit phone', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('0712345678')).toBe(true);
    });

    it('accepts a 12-digit international phone', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('254712345678')).toBe(true);
    });

    it('accepts phone with formatting characters', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('+254 712-345-678')).toBe(true);
    });

    it('rejects phone shorter than 9 digits', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('12345678')).toBe(false); // 8 digits
    });

    it('rejects phone longer than 12 digits', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('2547123456789')).toBe(false); // 13 digits
    });

    it('rejects empty string', async () => {
      const { validateAirtelPhone } = await import('@/lib/payments/airtel');
      expect(validateAirtelPhone('')).toBe(false);
    });
  });

  describe('initiateAirtelPayment', () => {
    beforeEach(() => {
      // Mock token endpoint
      mockAxiosPost.mockImplementation((url: string) => {
        if (url.includes('/auth/oauth2/token')) {
          return Promise.resolve({ data: { access_token: 'test-token' } });
        }
        // Payment endpoint
        return Promise.resolve({
          data: {
            data: { transaction: { id: 'airtel-tx-001', status: 'TIP' } },
            status: { code: '200', message: 'Successful', result_code: 'ESB000010', success: true },
          },
        });
      });
    });

    it('calls token endpoint then payment endpoint', async () => {
      const { initiateAirtelPayment } = await import('@/lib/payments/airtel');

      await initiateAirtelPayment({
        amount: 1000,
        phoneNumber: '+254712345678',
        referenceId: 'INV-TEST-001',
        description: 'School fee',
      });

      expect(mockAxiosPost).toHaveBeenCalledTimes(2);
      const [tokenCall, paymentCall] = mockAxiosPost.mock.calls;
      expect(tokenCall[0]).toContain('/auth/oauth2/token');
      expect(paymentCall[0]).toContain('/merchant/v1/payments/');
    });

    it('includes Bearer token in payment request', async () => {
      const { initiateAirtelPayment } = await import('@/lib/payments/airtel');

      await initiateAirtelPayment({ amount: 500, phoneNumber: '0712345678', referenceId: 'INV-002' });

      const paymentCall = mockAxiosPost.mock.calls[1];
      expect(paymentCall[2].headers['Authorization']).toBe('Bearer test-token');
    });

    it('throws when token fetch fails', async () => {
      mockAxiosPost.mockRejectedValueOnce(new Error('auth failed'));

      const { initiateAirtelPayment } = await import('@/lib/payments/airtel');

      await expect(
        initiateAirtelPayment({ amount: 100, phoneNumber: '712345678', referenceId: 'INV-003' })
      ).rejects.toThrow('Failed to authenticate with Airtel Money');
    });

    it('throws propagated error when payment endpoint fails', async () => {
      mockAxiosPost
        .mockResolvedValueOnce({ data: { access_token: 'token' } }) // auth OK
        .mockRejectedValueOnce(new Error('payment failed'));          // payment fails

      const { initiateAirtelPayment } = await import('@/lib/payments/airtel');

      await expect(
        initiateAirtelPayment({ amount: 100, phoneNumber: '712345678', referenceId: 'INV-004' })
      ).rejects.toThrow('payment failed');
    });

    it('strips country code 254 from phone number', async () => {
      const { initiateAirtelPayment } = await import('@/lib/payments/airtel');

      await initiateAirtelPayment({ amount: 100, phoneNumber: '254712345678', referenceId: 'INV-005' });

      const paymentCall = mockAxiosPost.mock.calls[1];
      const body = paymentCall[1];
      // After stripping 254: result should be "712345678"
      expect(body.subscriber.msisdn).toBe('712345678');
    });
  });

  describe('checkAirtelPaymentStatus', () => {
    beforeEach(() => {
      mockAxiosPost.mockResolvedValue({ data: { access_token: 'check-token' } });
      mockAxiosGet.mockResolvedValue({
        data: {
          data: { transaction: { id: 'tx-check-001', status: 'TS' } },
          status: { code: '200', message: 'Successful', result_code: 'ESB000010', success: true },
        },
      });
    });

    it('fetches token then queries status endpoint', async () => {
      const { checkAirtelPaymentStatus } = await import('@/lib/payments/airtel');

      await checkAirtelPaymentStatus('airtel-tx-001');

      expect(mockAxiosPost).toHaveBeenCalledWith(
        expect.stringContaining('/auth/oauth2/token'),
        expect.any(Object),
        expect.any(Object)
      );
      expect(mockAxiosGet).toHaveBeenCalledWith(
        expect.stringContaining('/standard/v1/payments/airtel-tx-001'),
        expect.any(Object)
      );
    });

    it('includes Bearer token in status request', async () => {
      const { checkAirtelPaymentStatus } = await import('@/lib/payments/airtel');

      await checkAirtelPaymentStatus('tx-abc');

      expect(mockAxiosGet).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer check-token' }),
        })
      );
    });

    it('throws when status check fails', async () => {
      mockAxiosGet.mockRejectedValue(new Error('status check failed'));

      const { checkAirtelPaymentStatus } = await import('@/lib/payments/airtel');

      await expect(checkAirtelPaymentStatus('tx-fail')).rejects.toThrow('status check failed');
    });
  });
});
