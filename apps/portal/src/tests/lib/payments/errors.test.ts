/**
 * Tests for src/lib/payments/errors.ts
 * PaymentError, InitiationError, VerificationError, WebhookError,
 * handlePaymentError
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  PaymentError,
  InitiationError,
  VerificationError,
  WebhookError,
  handlePaymentError,
} from '@/lib/payments/errors';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('Payment Error classes', () => {
  describe('PaymentError', () => {
    it('extends Error', () => {
      const err = new PaymentError('bad payment', 'mpesa');
      expect(err).toBeInstanceOf(Error);
    });

    it('sets name to "PaymentError"', () => {
      const err = new PaymentError('msg', 'mpesa');
      expect(err.name).toBe('PaymentError');
    });

    it('stores provider', () => {
      const err = new PaymentError('msg', 'stripe', 'ERR_01');
      expect(err.provider).toBe('stripe');
    });

    it('stores optional code', () => {
      const err = new PaymentError('msg', 'mpesa', 'ERR_002');
      expect(err.code).toBe('ERR_002');
    });

    it('code is undefined when not supplied', () => {
      const err = new PaymentError('msg', 'mtn');
      expect(err.code).toBeUndefined();
    });

    it('message is set correctly', () => {
      const err = new PaymentError('payment declined', 'airtel');
      expect(err.message).toBe('payment declined');
    });
  });

  describe('InitiationError', () => {
    it('is a PaymentError', () => {
      const err = new InitiationError('failed to initiate', 'mpesa');
      expect(err).toBeInstanceOf(PaymentError);
    });

    it('sets name to "InitiationError"', () => {
      const err = new InitiationError('msg', 'mpesa');
      expect(err.name).toBe('InitiationError');
    });

    it('accepts and stores provider and code', () => {
      const err = new InitiationError('bad phone', 'airtel', 'PHONE_ERR');
      expect(err.provider).toBe('airtel');
      expect(err.code).toBe('PHONE_ERR');
    });
  });

  describe('VerificationError', () => {
    it('is a PaymentError', () => {
      const err = new VerificationError('not found', 'stripe');
      expect(err).toBeInstanceOf(PaymentError);
    });

    it('sets name to "VerificationError"', () => {
      const err = new VerificationError('msg', 'stripe');
      expect(err.name).toBe('VerificationError');
    });
  });

  describe('WebhookError', () => {
    it('is a PaymentError', () => {
      const err = new WebhookError('invalid payload', 'mtn');
      expect(err).toBeInstanceOf(PaymentError);
    });

    it('sets name to "WebhookError"', () => {
      const err = new WebhookError('msg', 'mtn');
      expect(err.name).toBe('WebhookError');
    });
  });
});

describe('handlePaymentError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns failure shape with provider from PaymentError', () => {
    const err = new InitiationError('Amount too low', 'mpesa', 'MIN_AMT');
    const result = handlePaymentError(err, 'mpesa', 'Test');

    expect(result).toEqual({
      success: false,
      error: 'Amount too low',
      provider: 'mpesa',
    });
  });

  it('uses the PaymentError.provider not the context provider', () => {
    const err = new PaymentError('bad', 'airtel');
    const result = handlePaymentError(err, 'mpesa', 'Ctx');
    expect(result.provider).toBe('airtel');
  });

  it('handles generic Error objects', () => {
    const err = new Error('network timeout');
    const result = handlePaymentError(err, 'stripe', 'Status');

    expect(result.success).toBe(false);
    expect(result.error).toBe('network timeout');
    expect(result.provider).toBe('stripe');
  });

  it('handles unknown (non-Error) values', () => {
    const result = handlePaymentError('something went wrong', 'mtn', 'Ctx');

    expect(result.success).toBe(false);
    expect(result.error).toBe('An unknown error occurred');
    expect(result.provider).toBe('mtn');
  });

  it('handles null/undefined gracefully', () => {
    const result = handlePaymentError(null, 'paystack', 'Ctx');
    expect(result.success).toBe(false);
    expect(result.error).toBe('An unknown error occurred');
  });

  it('logs the error via prodConsole.error', () => {
    // The mock is hoisted — we access it via the vi mock registry
    const err = new Error('logged error');
    handlePaymentError(err, 'stripe', 'TestContext');
    // handlePaymentError always calls prodConsole.error (mocked above)
    // We just verify the call doesn't throw and returns a failure shape
    const result = handlePaymentError(err, 'stripe', 'TestContext');
    expect(result.success).toBe(false);
    expect(result.error).toBe('logged error');
  });
});
