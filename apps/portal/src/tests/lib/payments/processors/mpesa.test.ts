/**
 * Tests for M-Pesa Daraja API Client
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock mpesa-config before importing mpesa module
vi.mock('@/lib/payments/processors/mpesa-config', () => ({
  mpesaConfig: {
    consumerKey: 'test-consumer-key',
    consumerSecret: 'test-consumer-secret',
    passkey: 'test-passkey',
    shortcode: '174379',
    environment: 'sandbox' as const,
    callbackUrl: 'https://example.com/callback',
  },
  getMpesaEndpoint: vi.fn((endpoint: string) => {
    const endpoints: Record<string, string> = {
      oauth: 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      stkPush: 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      stkQuery: 'https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query',
    };
    return endpoints[endpoint];
  }),
  formatPhoneNumber: vi.fn((phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) return '254' + cleaned.substring(1);
    if (cleaned.startsWith('254')) return cleaned;
    if (cleaned.length === 9) return '254' + cleaned;
    return cleaned;
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { MpesaClient } from '@/lib/payments/processors/mpesa';

describe('MpesaClient', () => {
  let client: MpesaClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    client = new MpesaClient();
    vi.stubGlobal('fetch', mockFetch);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('getAccessToken (private, tested via initiateSTKPush)', () => {
    it('fetches and caches OAuth token', async () => {
      // First call: OAuth token
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'test-token-123', expires_in: '3599' }),
      });
      // Second call: STK Push
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          MerchantRequestID: 'mr-1',
          CheckoutRequestID: 'cr-1',
          ResponseCode: '0',
          ResponseDescription: 'Success',
          CustomerMessage: 'Enter PIN',
        }),
      });

      const result = await client.initiateSTKPush({
        phoneNumber: '0712345678',
        amount: 100,
        accountReference: 'FEE-001',
        transactionDesc: 'School fees',
      });

      expect(result.ResponseCode).toBe('0');
      expect(result.CheckoutRequestID).toBe('cr-1');

      // Second request should reuse cached token
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          MerchantRequestID: 'mr-2',
          CheckoutRequestID: 'cr-2',
          ResponseCode: '0',
          ResponseDescription: 'Success',
          CustomerMessage: 'Enter PIN',
        }),
      });

      await client.initiateSTKPush({
        phoneNumber: '0712345678',
        amount: 200,
        accountReference: 'FEE-002',
        transactionDesc: 'School fees 2',
      });

      // OAuth should only be called once (cached)
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('throws on OAuth failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
      });

      await expect(
        client.initiateSTKPush({
          phoneNumber: '0712345678',
          amount: 100,
          accountReference: 'REF',
          transactionDesc: 'Test',
        })
      ).rejects.toThrow('Failed to authenticate with M-Pesa API');
    });
  });

  describe('initiateSTKPush', () => {
    beforeEach(() => {
      // Setup OAuth success
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', expires_in: '3599' }),
      });
    });

    it('sends correct STK Push payload', async () => {
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          MerchantRequestID: 'mr-1',
          CheckoutRequestID: 'cr-1',
          ResponseCode: '0',
          ResponseDescription: 'Success',
          CustomerMessage: 'Enter PIN',
        }),
      });

      await client.initiateSTKPush({
        phoneNumber: '0712345678',
        amount: 1500.50,
        accountReference: 'FEE-2026-001',
        transactionDesc: 'Term 1 fees',
      });

      const stkCall = mockFetch.mock.calls[1];
      const body = JSON.parse(stkCall[1].body);
      expect(body.BusinessShortCode).toBe('174379');
      expect(body.Amount).toBe(1501); // Rounded
      expect(body.AccountReference).toBe('FEE-2026-001');
      expect(body.TransactionDesc).toBe('Term 1 fees');
      expect(body.TransactionType).toBe('CustomerPayBillOnline');
    });

    it('throws on non-zero response code', async () => {
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({
          MerchantRequestID: 'mr-1',
          CheckoutRequestID: 'cr-1',
          ResponseCode: '1',
          ResponseDescription: 'Insufficient balance',
          CustomerMessage: '',
        }),
      });

      await expect(
        client.initiateSTKPush({
          phoneNumber: '0712345678',
          amount: 100,
          accountReference: 'REF',
          transactionDesc: 'Test',
        })
      ).rejects.toThrow('Insufficient balance');
    });

    it('throws on network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(
        client.initiateSTKPush({
          phoneNumber: '0712345678',
          amount: 100,
          accountReference: 'REF',
          transactionDesc: 'Test',
        })
      ).rejects.toThrow('Network error');
    });
  });

  describe('querySTKPush', () => {
    beforeEach(() => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', expires_in: '3599' }),
      });
    });

    it('queries transaction status', async () => {
      const queryResponse = {
        ResponseCode: '0',
        ResponseDescription: 'Success',
        MerchantRequestID: 'mr-1',
        CheckoutRequestID: 'cr-1',
        ResultCode: '0',
        ResultDesc: 'The service request is processed successfully.',
      };
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve(queryResponse),
      });

      const result = await client.querySTKPush('cr-1');
      expect(result.ResultCode).toBe('0');
      expect(result.CheckoutRequestID).toBe('cr-1');

      const queryCall = mockFetch.mock.calls[1];
      const body = JSON.parse(queryCall[1].body);
      expect(body.CheckoutRequestID).toBe('cr-1');
      expect(body.BusinessShortCode).toBe('174379');
    });

    it('throws on fetch error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Timeout'));
      await expect(client.querySTKPush('cr-1')).rejects.toThrow('Timeout');
    });
  });

  describe('parsePaymentStatus', () => {
    it('returns completed for code 0', () => {
      expect(client.parsePaymentStatus('0')).toBe('completed');
    });

    it('returns cancelled for code 1032 (user cancelled)', () => {
      expect(client.parsePaymentStatus('1032')).toBe('cancelled');
    });

    it('returns cancelled for code 1037 (timeout)', () => {
      expect(client.parsePaymentStatus('1037')).toBe('cancelled');
    });

    it('returns failed for code 1 (insufficient balance)', () => {
      expect(client.parsePaymentStatus('1')).toBe('failed');
    });

    it('returns failed for code 2001 (wrong PIN)', () => {
      expect(client.parsePaymentStatus('2001')).toBe('failed');
    });

    it('returns pending for unknown codes', () => {
      expect(client.parsePaymentStatus('999')).toBe('pending');
      expect(client.parsePaymentStatus('5000')).toBe('pending');
    });
  });
});
