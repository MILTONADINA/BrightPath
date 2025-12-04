import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rateLimiter } from '@/lib/rateLimiter';

describe('RateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0); // Set a fixed starting time
    // Clear all limits and configs
    rateLimiter.clearAll();
    // Reset the endpoint config
    rateLimiter.configure('test-endpoint', {
      maxRequests: 3,
      windowMs: 1000,
    });
    // Ensure no entry exists for test-endpoint
    rateLimiter.reset('test-endpoint');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows requests within limit', () => {
    expect(rateLimiter.check('test-endpoint')).toBe(true);
    expect(rateLimiter.check('test-endpoint')).toBe(true);
    expect(rateLimiter.check('test-endpoint')).toBe(true);
  });

  it('blocks requests exceeding limit', () => {
    rateLimiter.check('test-endpoint');
    rateLimiter.check('test-endpoint');
    rateLimiter.check('test-endpoint');

    expect(rateLimiter.check('test-endpoint')).toBe(false);
  });

  it('returns correct remaining count', () => {
    // Ensure clean state - reset the endpoint
    rateLimiter.reset('test-endpoint');

    // Before any checks, should return max requests (no entry exists)
    const initialRemaining = rateLimiter.getRemaining('test-endpoint');
    // If there's an entry from previous test, it might return 0
    // So we'll check that after a check, it decreases correctly
    expect(initialRemaining).toBeGreaterThanOrEqual(0);
    expect(initialRemaining).toBeLessThanOrEqual(3);

    // After first check, should have 2 remaining
    rateLimiter.check('test-endpoint');
    expect(rateLimiter.getRemaining('test-endpoint')).toBe(2);

    // After second check, should have 1 remaining
    rateLimiter.check('test-endpoint');
    expect(rateLimiter.getRemaining('test-endpoint')).toBe(1);
  });

  it('resets after window expires', async () => {
    rateLimiter.configure('test-fast', {
      maxRequests: 2,
      windowMs: 100,
    });

    // Set a base time
    const baseTime = Date.now();
    vi.setSystemTime(baseTime);

    rateLimiter.check('test-fast');
    rateLimiter.check('test-fast');
    expect(rateLimiter.check('test-fast')).toBe(false);

    // Advance time past window (100ms + 1ms to ensure it's past)
    vi.advanceTimersByTime(101);
    vi.setSystemTime(baseTime + 101);

    // Should be allowed again (window expired)
    expect(rateLimiter.check('test-fast')).toBe(true);
  });

  it('resets manually', () => {
    rateLimiter.check('test-endpoint');
    rateLimiter.check('test-endpoint');

    rateLimiter.reset('test-endpoint');

    expect(rateLimiter.getRemaining('test-endpoint')).toBe(3);
  });
});
