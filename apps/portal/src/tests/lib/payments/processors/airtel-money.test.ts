/**
 * Tests for Airtel Money API Client
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { AirtelMoneyClient, airtelConfig } from '@/lib/payments/processors/airtel-money';

describe('AirtelMoneyClient', () => {
  let client: AirtelMoneyClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    client = new AirtelMoneyClient();
    vi.stubGlobal('fetch', mockFetch);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('airtelConfig', () => {
    it('has required configuration fields', () => {
      expect(airtelConfig).toHaveProperty('clientId');
      expect(airtelConfig).toHaveProperty('clientSecret');
      expect(airtelConfig).toHaveProperty('environment');
      expect(airtelConfig).toHaveProperty('callbackUrl');
    });

    it('defaults to sandbox environment', () => {
      expect(airtelConfig.environment).toBe('sandbox');
    });

    it('has a default callback URL', () => {
      expect(airtelConfig.callbackUrl).toContain('webhooks/airtel');
    });
  });

  describe('initiatePayment', () => {
    it('authenticates and initiates payment', async () => {
      // OAuth token response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'airtel-token-123',
          expires_in: 3600,
          token_type: 'bearer',
        }),
      });

      // Payment response
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          data: {
            transaction: {
              airtel_money_id: 'AM-001',
              id: 'txn-1',
              status: 'initiated',
            },
          },
          status: {
            code: '200',
            message: 'Success',
            result_code: 'ESB000010',
            response_code: 'DP00800001006',
            success: true,
          },
        }),
      });

      const result = await client.initiatePayment({
        phoneNumber: '+256712345678',
        amount: 50000,
        reference: 'FEE-001',
        transactionId: 'txn-1',
      });

      expect(result.status.success).toBe(true);
      expect(result.data.transaction.id).toBe('txn-1');

      // Verify auth call
      const authCall = mockFetch.mock.calls[0];
      expect(authCall[0]).toContain('oauth2/token');
      const authBody = JSON.parse(authCall[1].body);
      expect(authBody.grant_type).toBe('client_credentials');

      // Verify payment call
      const paymentCall = mockFetch.mock.calls[1];
      expect(paymentCall[1].headers['X-Country']).toBe('UG');
      expect(paymentCall[1].headers['X-Currency']).toBe('UGX');
      const paymentBody = JSON.parse(paymentCall[1].body);
      expect(paymentBody.subscriber.msisdn).toBe('256712345678'); // + stripped
      expect(paymentBody.transaction.amount).toBe(50000);
    });

    it('caches access token for subsequent requests', async () => {
      // First call: auth + payment
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', expires_in: 3600, token_type: 'bearer' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          data: { transaction: { airtel_money_id: 'AM-1', id: 't1', status: 'ok' } },
          status: { code: '200', message: 'OK', result_code: 'ESB000010', response_code: 'DP00800001006', success: true },
        }),
      });

      await client.initiatePayment({ phoneNumber: '+256712345678', amount: 1000, reference: 'REF1', transactionId: 't1' });

      // Second call: no auth needed
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          data: { transaction: { airtel_money_id: 'AM-2', id: 't2', status: 'ok' } },
          status: { code: '200', message: 'OK', result_code: 'ESB000010', response_code: 'DP00800001006', success: true },
        }),
      });

      await client.initiatePayment({ phoneNumber: '+256712345678', amount: 2000, reference: 'REF2', transactionId: 't2' });

      // Only 3 calls total (1 auth + 2 payments)
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('throws on auth failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      await expect(
        client.initiatePayment({ phoneNumber: '+256712345678', amount: 1000, reference: 'REF', transactionId: 't1' })
      ).rejects.toThrow('Airtel Money OAuth failed: 401');
    });

    it('throws on payment failure (success: false)', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', expires_in: 3600, token_type: 'bearer' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          data: { transaction: { airtel_money_id: '', id: '', status: '' } },
          status: { code: '500', message: 'Insufficient funds', result_code: 'ESB000002', response_code: 'DP00800001001', success: false },
        }),
      });

      await expect(
        client.initiatePayment({ phoneNumber: '+256712345678', amount: 1000, reference: 'REF', transactionId: 't1' })
      ).rejects.toThrow('Insufficient funds');
    });

    it('throws on network error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', expires_in: 3600, token_type: 'bearer' }),
      });
      mockFetch.mockRejectedValueOnce(new Error('Network timeout'));

      await expect(
        client.initiatePayment({ phoneNumber: '+256712345678', amount: 1000, reference: 'REF', transactionId: 't1' })
      ).rejects.toThrow('Network timeout');
    });
  });
});
