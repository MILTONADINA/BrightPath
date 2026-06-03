/**
 * Tests for lib/error-recovery.ts
 *
 * Tests isRecoverableError, isQuotaExceededError, isPaymentTimeoutError,
 * isNetworkFailureError, retryWithBackoff, getRecoveryStrategy,
 * handleQuotaExceeded, handlePaymentTimeout, handleNetworkFailure.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
  }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: vi.fn((err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === 'object' && err !== null && 'message' in err) {
      return String((err as { message: unknown }).message);
    }
    return String(err);
  }),
}));

vi.mock('@/lib/offlineMode', () => ({
  handleSupabaseError: vi.fn(() => false),
}));

import { toast } from 'sonner';
import {
  isRecoverableError,
  isQuotaExceededError,
  isPaymentTimeoutError,
  isNetworkFailureError,
  retryWithBackoff,
  getRecoveryStrategy,
  handleQuotaExceeded,
  handlePaymentTimeout,
  handleNetworkFailure,
} from '@/lib/error-recovery';

describe('lib/error-recovery.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Simulate online by default
    Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });
  });

  // ===== isRecoverableError =====
  describe('isRecoverableError', () => {
    it('returns true for network errors', () => {
      expect(isRecoverableError(new Error('network error'))).toBe(true);
      expect(isRecoverableError(new Error('fetch failed'))).toBe(true);
      expect(isRecoverableError(new Error('connection refused'))).toBe(true);
      expect(isRecoverableError(new Error('timeout'))).toBe(true);
    });

    it('returns true for ECONNREFUSED code', () => {
      expect(isRecoverableError({ message: 'conn refused', code: 'ECONNREFUSED' })).toBe(true);
    });

    it('returns true for rate limit errors', () => {
      expect(isRecoverableError(new Error('rate limit exceeded'))).toBe(true);
      expect(isRecoverableError(new Error('too many requests'))).toBe(true);
      expect(isRecoverableError({ message: 'err', code: '429' })).toBe(true);
    });

    it('returns true for server 5xx error codes', () => {
      expect(isRecoverableError({ message: 'error', code: '500' })).toBe(true);
      expect(isRecoverableError({ message: 'error', code: '502' })).toBe(true);
      expect(isRecoverableError({ message: 'error', code: '503' })).toBe(true);
      expect(isRecoverableError({ message: 'error', code: '504' })).toBe(true);
    });

    it('returns true when navigator.onLine is false', () => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      expect(isRecoverableError(new Error('some error'))).toBe(true);
    });

    it('returns false for non-recoverable errors', () => {
      expect(isRecoverableError(new Error('invalid input'))).toBe(false);
      expect(isRecoverableError(new Error('validation failed'))).toBe(false);
    });
  });

  // ===== isQuotaExceededError =====
  describe('isQuotaExceededError', () => {
    it('returns true for quota-related messages', () => {
      expect(isQuotaExceededError(new Error('quota exceeded'))).toBe(true);
      expect(isQuotaExceededError(new Error('limit reached'))).toBe(true);
      expect(isQuotaExceededError(new Error('storage exceeded'))).toBe(true);
    });

    it('returns true for QUOTA_EXCEEDED code', () => {
      expect(isQuotaExceededError({ message: 'err', code: 'QUOTA_EXCEEDED' })).toBe(true);
    });

    it('returns false for non-quota errors', () => {
      expect(isQuotaExceededError(new Error('network error'))).toBe(false);
      expect(isQuotaExceededError(new Error('invalid credentials'))).toBe(false);
    });
  });

  // ===== isPaymentTimeoutError =====
  describe('isPaymentTimeoutError', () => {
    it('returns true for payment + timeout in message', () => {
      expect(isPaymentTimeoutError(new Error('payment timeout'))).toBe(true);
    });

    it('returns true for payment_timeout in message (underscore variant)', () => {
      expect(isPaymentTimeoutError(new Error('payment_timeout error'))).toBe(true);
    });

    it('returns true for payment_timeout in message', () => {
      expect(isPaymentTimeoutError(new Error('payment_timeout'))).toBe(true);
    });

    it('returns true for PAYMENT_TIMEOUT code', () => {
      expect(isPaymentTimeoutError({ message: 'err', code: 'PAYMENT_TIMEOUT' })).toBe(true);
    });

    it('returns false for non-payment timeout errors', () => {
      expect(isPaymentTimeoutError(new Error('network timeout'))).toBe(false);
      expect(isPaymentTimeoutError(new Error('payment failed'))).toBe(false);
    });
  });

  // ===== isNetworkFailureError =====
  describe('isNetworkFailureError', () => {
    it('returns true for network/fetch/connection messages', () => {
      expect(isNetworkFailureError(new Error('network failure'))).toBe(true);
      expect(isNetworkFailureError(new Error('failed to fetch'))).toBe(true);
      expect(isNetworkFailureError(new Error('connection error'))).toBe(true);
    });

    it('returns true for ECONNREFUSED, ETIMEDOUT, ENOTFOUND codes', () => {
      expect(isNetworkFailureError({ message: 'err', code: 'ECONNREFUSED' })).toBe(true);
      expect(isNetworkFailureError({ message: 'err', code: 'ETIMEDOUT' })).toBe(true);
      expect(isNetworkFailureError({ message: 'err', code: 'ENOTFOUND' })).toBe(true);
    });

    it('returns true when offline', () => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      expect(isNetworkFailureError(new Error('random'))).toBe(true);
    });

    it('returns false for non-network errors', () => {
      expect(isNetworkFailureError(new Error('invalid email'))).toBe(false);
    });
  });

  // ===== retryWithBackoff =====
  describe('retryWithBackoff', () => {
    it('returns result immediately on success', async () => {
      const fn = vi.fn().mockResolvedValue('ok');
      const result = await retryWithBackoff(fn, { retryDelay: 0 });
      expect(result).toBe('ok');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('retries on recoverable errors and succeeds', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('network error'))
        .mockResolvedValue('success');
      const result = await retryWithBackoff(fn, { maxRetries: 2, retryDelay: 0, exponentialBackoff: false });
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('throws after maxRetries exhausted', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('network error'));
      await expect(retryWithBackoff(fn, { maxRetries: 2, retryDelay: 0, exponentialBackoff: false }))
        .rejects.toThrow('network error');
      expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
    });

    it('does not retry non-recoverable errors', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('invalid credentials'));
      await expect(retryWithBackoff(fn, { maxRetries: 3, retryDelay: 0 }))
        .rejects.toThrow('invalid credentials');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('calls onRetry callback with attempt number', async () => {
      const onRetry = vi.fn();
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('network error'))
        .mockResolvedValue('done');
      await retryWithBackoff(fn, { maxRetries: 2, retryDelay: 0, exponentialBackoff: false, onRetry });
      expect(onRetry).toHaveBeenCalledWith(1);
    });
  });

  // ===== getRecoveryStrategy =====
  describe('getRecoveryStrategy', () => {
    it('returns canRetry=false for quota exceeded', () => {
      const strategy = getRecoveryStrategy(new Error('quota exceeded'));
      expect(strategy.canRetry).toBe(false);
      expect(strategy.shouldShowRetry).toBe(false);
      expect(strategy.action).toBeDefined();
    });

    it('returns canRetry=true for payment timeout', () => {
      const strategy = getRecoveryStrategy(new Error('payment timeout'));
      expect(strategy.canRetry).toBe(true);
      expect(strategy.shouldShowRetry).toBe(true);
    });

    it('returns canRetry=true with action for network failure', () => {
      const strategy = getRecoveryStrategy(new Error('network failure'));
      expect(strategy.canRetry).toBe(true);
      expect(strategy.action).toBeDefined();
    });

    it('returns canRetry=true for generic recoverable error', () => {
      const strategy = getRecoveryStrategy({ message: 'err', code: '503' });
      expect(strategy.canRetry).toBe(true);
    });

    it('returns canRetry=false for non-recoverable error', () => {
      const strategy = getRecoveryStrategy(new Error('validation failed'));
      expect(strategy.canRetry).toBe(false);
      expect(strategy.shouldShowRetry).toBe(false);
    });

    it('includes a message in every strategy', () => {
      const errors = [
        new Error('quota exceeded'),
        new Error('payment timeout'),
        new Error('network failure'),
        new Error('validation failed'),
      ];
      errors.forEach(err => {
        const strategy = getRecoveryStrategy(err);
        expect(typeof strategy.message).toBe('string');
        expect(strategy.message.length).toBeGreaterThan(0);
      });
    });
  });

  // ===== handleQuotaExceeded =====
  describe('handleQuotaExceeded', () => {
    it('calls toast.error with upgrade message', () => {
      handleQuotaExceeded(new Error('quota'));
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Upgrade'),
        expect.any(Object)
      );
    });

    it('includes featureName in message when provided', () => {
      handleQuotaExceeded(new Error('quota'), 'students');
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('students'),
        expect.any(Object)
      );
    });
  });

  // ===== handlePaymentTimeout =====
  describe('handlePaymentTimeout', () => {
    it('calls toast.error with payment timeout message', () => {
      handlePaymentTimeout(new Error('payment timeout'));
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Payment'),
        expect.any(Object)
      );
    });

    it('includes transactionId action when provided', () => {
      handlePaymentTimeout(new Error('payment timeout'), 'txn-123');
      expect(toast.error).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: expect.any(Object) })
      );
    });

    it('passes undefined action when no transactionId', () => {
      handlePaymentTimeout(new Error('payment timeout'));
      expect(toast.error).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ action: undefined })
      );
    });
  });

  // ===== handleNetworkFailure =====
  describe('handleNetworkFailure', () => {
    it('returns false for non-network errors', () => {
      const result = handleNetworkFailure(new Error('validation failed'));
      expect(result).toBe(false);
    });

    it('returns true for network errors', () => {
      const result = handleNetworkFailure(new Error('network failure'));
      expect(result).toBe(true);
    });

    it('shows connection error toast when handleSupabaseError returns false', () => {
      handleNetworkFailure(new Error('network failure'));
      expect(toast.error).toHaveBeenCalled();
    });
  });
});
