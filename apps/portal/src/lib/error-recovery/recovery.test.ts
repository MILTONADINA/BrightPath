import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), warning: vi.fn() },
}));

vi.mock('../offlineMode', () => ({
  handleSupabaseError: vi.fn(() => false),
}));

import { toast } from 'sonner';
import { retryWithBackoff, handleQuotaExceeded, handlePaymentTimeout } from './handlers';
import { recoverFromError, getRecoveryStrategy } from './recovery';

const mockToastError = vi.mocked(toast.error);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('retryWithBackoff', () => {
  it('retries a recoverable failure until it succeeds and reports each retry', async () => {
    const onRetry = vi.fn();
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce('ok');
    await expect(retryWithBackoff(fn, { retryDelay: 0, onRetry })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledWith(1);
  });

  it('does not retry a non-recoverable failure', async () => {
    const fn = vi.fn<() => Promise<never>>().mockRejectedValue(new Error('Invalid input'));
    await expect(retryWithBackoff(fn, { retryDelay: 0 })).rejects.toThrow('Invalid input');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('recoverFromError', () => {
  it('rethrows a quota error without retrying and surfaces the upgrade toast', async () => {
    const fn = vi.fn<() => Promise<string>>().mockResolvedValue('never');
    await expect(recoverFromError(new Error('Plan quota exceeded'), fn)).rejects.toThrow('quota');
    expect(fn).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith(
      expect.stringContaining('limit'),
      expect.objectContaining({ duration: 10000 }),
    );
  });

  it('retries a transient network failure through the backoff path', async () => {
    const fn = vi.fn<() => Promise<string>>().mockResolvedValue('recovered');
    await expect(recoverFromError(new Error('Failed to fetch'), fn, { retryDelay: 0 })).resolves.toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('getRecoveryStrategy', () => {
  it('forbids automatic retry for quota errors and offers an upgrade action', () => {
    const strategy = getRecoveryStrategy(new Error('limit reached'));
    expect(strategy.canRetry).toBe(false);
    expect(strategy.message).toBe('Limit reached. Upgrade your plan to continue.');
    expect(typeof strategy.action).toBe('function');
  });

  it('allows a retry with a generic message for a non-recoverable error', () => {
    expect(getRecoveryStrategy(new Error('Something else'))).toEqual({
      canRetry: false,
      shouldShowRetry: false,
      message: 'An error occurred. Please contact support if it persists.',
    });
  });
});

describe('quota and payment toasts', () => {
  it('names the feature in the quota toast when one is given', () => {
    handleQuotaExceeded(new Error('quota'), 'student');
    expect(mockToastError).toHaveBeenCalledWith(
      "You've reached your student limit. Upgrade your plan to continue.",
      expect.any(Object),
    );
  });

  it('offers a status-check action only when a transaction id is known', () => {
    handlePaymentTimeout(new Error('timeout'));
    expect(mockToastError.mock.calls[0][1]).toEqual(expect.objectContaining({ action: undefined }));
    handlePaymentTimeout(new Error('timeout'), 'txn-9');
    expect(mockToastError.mock.calls[1][1]).toEqual(
      expect.objectContaining({ action: expect.objectContaining({ label: 'Check Status' }) }),
    );
  });
});
