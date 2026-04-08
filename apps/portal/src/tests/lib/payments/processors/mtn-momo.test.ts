/**
 * Tests for MTN MoMo Collections API Client
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { MtnMomoClient, mtnConfig } from '@/lib/payments/processors/mtn-momo';

describe('MtnMomoClient', () => {
  let client: MtnMomoClient;
  const mockFetch = vi.fn();

  beforeEach(() => {
    client = new MtnMomoClient();
    vi.stubGlobal('fetch', mockFetch);
    vi.stubGlobal('crypto', { randomUUID: () => 'test-uuid-1234' });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('mtnConfig', () => {
    it('has required configuration fields', () => {
      expect(mtnConfig).toHaveProperty('subscriptionKey');
      expect(mtnConfig).toHaveProperty('apiUser');
      expect(mtnConfig).toHaveProperty('apiKey');
      expect(mtnConfig).toHaveProperty('environment');
      expect(mtnConfig).toHaveProperty('callbackUrl');
      expect(mtnConfig).toHaveProperty('targetEnvironment');
    });

    it('defaults to sandbox environment', () => {
      expect(mtnConfig.environment).toBe('sandbox');
    });

    it('has a default callback URL', () => {
      expect(mtnConfig.callbackUrl).toContain('webhooks/mtn');
    });
  });

  describe('requestToPay', () => {
    const paymentRequest = {
      amount: '10000',
      currency: 'UGX',
      externalId: 'ext-123',
      payer: { partyIdType: 'MSISDN' as const, partyId: '256712345678' },
      payerMessage: 'School fees payment',
      payeeNote: 'FEE-001',
    };

    it('authenticates and requests payment', async () => {
      // OAuth response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'mtn-token', token_type: 'Bearer', expires_in: 3600 }),
      });

      // Request to pay response (202 Accepted, no body)
      mockFetch.mockResolvedValueOnce({
        ok: true,
      });

      const result = await client.requestToPay(paymentRequest);
      expect(result.referenceId).toBe('test-uuid-1234');

      // Verify auth call
      const authCall = mockFetch.mock.calls[0];
      expect(authCall[0]).toContain('/token/');
      expect(authCall[1].headers['Ocp-Apim-Subscription-Key']).toBe(mtnConfig.subscriptionKey);

      // Verify payment call
      const paymentCall = mockFetch.mock.calls[1];
      expect(paymentCall[0]).toContain('/requesttopay');
      expect(paymentCall[1].headers['X-Reference-Id']).toBe('test-uuid-1234');
      expect(paymentCall[1].headers['X-Target-Environment']).toBe(mtnConfig.targetEnvironment);
      const body = JSON.parse(paymentCall[1].body);
      expect(body.amount).toBe('10000');
      expect(body.payer.partyId).toBe('256712345678');
    });

    it('caches token for subsequent requests', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 }),
      });
      mockFetch.mockResolvedValueOnce({ ok: true });
      await client.requestToPay(paymentRequest);

      mockFetch.mockResolvedValueOnce({ ok: true });
      await client.requestToPay(paymentRequest);

      // 1 auth + 2 payments = 3
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });

    it('throws on auth failure', async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, status: 401 });

      await expect(client.requestToPay(paymentRequest)).rejects.toThrow('MTN MoMo OAuth failed: 401');
    });

    it('throws on payment request failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: () => Promise.resolve('Internal error'),
      });

      await expect(client.requestToPay(paymentRequest)).rejects.toThrow('MTN MoMo request failed: 500');
    });
  });

  describe('getPaymentStatus', () => {
    it('returns payment status', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 }),
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          amount: '10000',
          currency: 'UGX',
          financialTransactionId: 'ft-001',
          externalId: 'ext-123',
          payer: { partyIdType: 'MSISDN', partyId: '256712345678' },
          status: 'SUCCESSFUL',
        }),
      });

      const result = await client.getPaymentStatus('ref-123');
      expect(result.status).toBe('SUCCESSFUL');
      expect(result.amount).toBe('10000');

      const statusCall = mockFetch.mock.calls[1];
      expect(statusCall[0]).toContain('/requesttopay/ref-123');
      expect(statusCall[1].method).toBe('GET');
    });

    it('throws on status check failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 }),
      });
      mockFetch.mockResolvedValueOnce({ ok: false, status: 404 });

      await expect(client.getPaymentStatus('ref-invalid')).rejects.toThrow('MTN MoMo status check failed: 404');
    });
  });

  describe('parseStatus', () => {
    it('returns completed for SUCCESSFUL', () => {
      expect(client.parseStatus('SUCCESSFUL')).toBe('completed');
    });

    it('returns failed for FAILED', () => {
      expect(client.parseStatus('FAILED')).toBe('failed');
    });

    it('returns pending for PENDING', () => {
      expect(client.parseStatus('PENDING')).toBe('pending');
    });

    it('returns pending for unknown status', () => {
      expect(client.parseStatus('UNKNOWN' as 'PENDING')).toBe('pending');
    });
  });
});
