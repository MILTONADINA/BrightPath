/**
 * Tests for src/lib/payments/MockProvider.ts
 * MockProvider — initiate, getStatus, verifyWebhook
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MockProvider } from '@/lib/payments/MockProvider';
import { InitiationError } from '@/lib/payments/errors';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('MockProvider', () => {
  let provider: MockProvider;

  beforeEach(() => {
    provider = new MockProvider();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('provider identity', () => {
    it('has name "mock"', () => {
      expect(provider.name).toBe('mock');
    });
  });

  describe('initiate', () => {
    it('returns success with MOCK_ prefixed transactionId', async () => {
      const result = await provider.initiate({
        amount: '500',
        currency: 'KES',
        reference: 'INV-001',
        description: 'Test payment',
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toMatch(/^MOCK_/);
      expect(result.provider).toBe('mock');
    });

    it('throws InitiationError for negative amounts', async () => {
      await expect(
        provider.initiate({
          amount: '-100',
          currency: 'NGN',
          reference: 'INV-002',
          description: 'Negative',
        })
      ).rejects.toThrow(InitiationError);
    });

    it('throws InitiationError with correct message for negative amounts', async () => {
      await expect(
        provider.initiate({ amount: '-1', currency: 'NGN', reference: 'x', description: 'x' })
      ).rejects.toThrow('Amount cannot be negative');
    });

    it.each(['NaN', 'Infinity', '1e3', '0.001'])('rejects inexact amount %s', async (amount) => {
      await expect(provider.initiate({ amount, currency: 'KES', reference: 'x', description: 'x' }))
        .rejects.toThrow(InitiationError);
    });

    it('accepts a large exact decimal without rounding it', async () => {
      const result = await provider.initiate({ amount: '90071992547409.91', currency: 'KES', reference: 'x', description: 'x' });
      expect(result.success).toBe(true);
    });

    it('returns failure response for "fail" scenario metadata', async () => {
      const result = await provider.initiate({
        amount: '100',
        currency: 'KES',
        reference: 'INV-003',
        description: 'Failing',
        metadata: { scenario: 'fail' },
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Mock failure scenario');
    });

    it('succeeds for zero amount', async () => {
      const result = await provider.initiate({
        amount: '0',
        currency: 'KES',
        reference: 'INV-004',
        description: 'Zero',
      });

      expect(result.success).toBe(true);
    });

    it('includes provider name in response', async () => {
      const result = await provider.initiate({
        amount: '200',
        currency: 'GHS',
        reference: 'INV-005',
        description: 'Fee',
      });

      expect(result.provider).toBe('mock');
    });
  });

  describe('getStatus', () => {
    it('returns "failed" for transactionId containing FAIL', async () => {
      const result = await provider.getStatus('MOCK_FAIL_123');
      expect(result.status).toBe('failed');
      expect(result.transactionId).toBe('MOCK_FAIL_123');
    });

    it('returns "pending" for transactionId containing PENDING', async () => {
      const result = await provider.getStatus('MOCK_PENDING_456');
      expect(result.status).toBe('pending');
    });

    it('returns "success" for regular transactionId', async () => {
      const result = await provider.getStatus('MOCK_1234567890');
      expect(result.status).toBe('success');
    });

    it('includes amount and paidAt on success', async () => {
      const result = await provider.getStatus('MOCK_1234567890');
      expect(result.amount).toBe('100');
      expect(result.paidAt).toBeDefined();
    });

    it('case-sensitively checks for FAIL substring', async () => {
      // "fail" lowercase should NOT match FAIL check
      const result = await provider.getStatus('MOCK_fail_lowercase');
      expect(result.status).toBe('success');
    });
  });

  describe('verifyWebhook', () => {
    const validPayload = {
      transactionId: 'MOCK_TX_001',
      status: 'success',
      amount: 1500,
      currency: 'KES',
      reference: 'INV-099',
    };

    it('returns WebhookPayload for a valid payload', async () => {
      const result = await provider.verifyWebhook(validPayload, 'sig-abc');

      expect(result).not.toBeNull();
      expect(result!.provider).toBe('mock');
      expect(result!.transactionId).toBe('MOCK_TX_001');
      expect(result!.status).toBe('success');
      expect(result!.amount).toBe('1500');
      expect(result!.currency).toBe('KES');
      expect(result!.reference).toBe('INV-099');
    });

    it('includes raw payload in response', async () => {
      const result = await provider.verifyWebhook(validPayload, 'sig');
      expect(result!.raw).toEqual(validPayload);
    });

    it('returns null when transactionId is missing', async () => {
      const result = await provider.verifyWebhook(
        { status: 'success', amount: 100, currency: 'NGN', reference: 'r1' },
        'sig'
      );
      expect(result).toBeNull();
    });

    it('returns null when status is missing', async () => {
      const result = await provider.verifyWebhook(
        { transactionId: 'TX1', amount: 100, currency: 'NGN', reference: 'r1' },
        'sig'
      );
      expect(result).toBeNull();
    });

    it('returns null when amount is missing', async () => {
      const result = await provider.verifyWebhook(
        { transactionId: 'TX1', status: 'success', currency: 'NGN', reference: 'r1' },
        'sig'
      );
      expect(result).toBeNull();
    });

    it('returns null when currency is missing', async () => {
      const result = await provider.verifyWebhook(
        { transactionId: 'TX1', status: 'success', amount: 100, reference: 'r1' },
        'sig'
      );
      expect(result).toBeNull();
    });

    it('returns null when reference is missing', async () => {
      const result = await provider.verifyWebhook(
        { transactionId: 'TX1', status: 'success', amount: 100, currency: 'NGN' },
        'sig'
      );
      expect(result).toBeNull();
    });

    it('includes a timestamp in the response', async () => {
      const result = await provider.verifyWebhook(validPayload, 'sig');
      expect(typeof result!.timestamp).toBe('string');
    });
  });
});
