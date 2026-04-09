/**
 * Extended tests for rateLimiter.ts
 *
 * Covers useRateLimit hook, rateLimit decorator, preconfigured endpoints,
 * and edge cases not covered by the base test.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { rateLimiter, useRateLimit, rateLimit } from '@/lib/rateLimiter';

describe('rateLimiter — preconfigured endpoints', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });

  afterEach(() => {
    vi.useRealTimers();
    rateLimiter.clearAll();
  });

  it('auth:login allows 5 requests', () => {
    for (let i = 0; i < 5; i++) {
      expect(rateLimiter.check('auth:login')).toBe(true);
    }
    expect(rateLimiter.check('auth:login')).toBe(false);
  });

  it('auth:signup allows 3 requests', () => {
    for (let i = 0; i < 3; i++) {
      expect(rateLimiter.check('auth:signup')).toBe(true);
    }
    expect(rateLimiter.check('auth:signup')).toBe(false);
  });

  it('auth:reset-password allows 3 requests', () => {
    for (let i = 0; i < 3; i++) {
      expect(rateLimiter.check('auth:reset-password')).toBe(true);
    }
    expect(rateLimiter.check('auth:reset-password')).toBe(false);
  });

  it('payment:initiate allows 5 requests', () => {
    for (let i = 0; i < 5; i++) {
      expect(rateLimiter.check('payment:initiate')).toBe(true);
    }
    expect(rateLimiter.check('payment:initiate')).toBe(false);
  });

  it('communication:send allows 10 requests', () => {
    for (let i = 0; i < 10; i++) {
      expect(rateLimiter.check('communication:send')).toBe(true);
    }
    expect(rateLimiter.check('communication:send')).toBe(false);
  });

  it('api:general allows 100 requests', () => {
    for (let i = 0; i < 100; i++) {
      expect(rateLimiter.check('api:general')).toBe(true);
    }
    expect(rateLimiter.check('api:general')).toBe(false);
  });
});

describe('rateLimiter — unconfigured key', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    rateLimiter.clearAll();
  });

  it('allows requests for unconfigured key', () => {
    expect(rateLimiter.check('unknown-endpoint')).toBe(true);
  });

  it('getRemaining returns Infinity for unconfigured key', () => {
    expect(rateLimiter.getRemaining('unknown-endpoint')).toBe(Infinity);
  });

  it('getResetTime returns 0 for unused key', () => {
    expect(rateLimiter.getResetTime('unused-key')).toBe(0);
  });
});

describe('rateLimiter — getResetTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    rateLimiter.configure('timed', { maxRequests: 1, windowMs: 5000 });
    rateLimiter.reset('timed');
  });

  afterEach(() => {
    vi.useRealTimers();
    rateLimiter.clearAll();
  });

  it('returns positive reset time after request', () => {
    rateLimiter.check('timed');
    const resetTime = rateLimiter.getResetTime('timed');
    expect(resetTime).toBeGreaterThan(0);
    expect(resetTime).toBeLessThanOrEqual(5000);
  });

  it('returns 0 after window expires', () => {
    rateLimiter.check('timed');
    vi.advanceTimersByTime(5001);
    vi.setSystemTime(6001);
    expect(rateLimiter.getResetTime('timed')).toBe(0);
  });
});

describe('rateLimiter — clearAll', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('clears all tracked limits', () => {
    rateLimiter.configure('clear-test', { maxRequests: 1, windowMs: 10000 });
    rateLimiter.check('clear-test');
    expect(rateLimiter.check('clear-test')).toBe(false);

    rateLimiter.clearAll();
    // After clearAll, entry is gone, so next check starts fresh
    expect(rateLimiter.check('clear-test')).toBe(true);
  });
});

describe('useRateLimit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    rateLimiter.configure('hook-test', { maxRequests: 2, windowMs: 5000 });
    rateLimiter.reset('hook-test');
  });

  afterEach(() => {
    vi.useRealTimers();
    rateLimiter.clearAll();
  });

  it('returns check, getRemaining, getResetTime, reset functions', () => {
    const result = useRateLimit('hook-test');
    expect(typeof result.check).toBe('function');
    expect(typeof result.getRemaining).toBe('function');
    expect(typeof result.getResetTime).toBe('function');
    expect(typeof result.reset).toBe('function');
  });

  it('check returns true when within limit', () => {
    const { check } = useRateLimit('hook-test');
    expect(check()).toBe(true);
    expect(check()).toBe(true);
  });

  it('check returns false when limit exceeded', () => {
    const { check } = useRateLimit('hook-test');
    check();
    check();
    expect(check()).toBe(false);
  });

  it('getRemaining tracks correctly', () => {
    const { check, getRemaining } = useRateLimit('hook-test');
    expect(getRemaining()).toBe(2);
    check();
    expect(getRemaining()).toBe(1);
    check();
    expect(getRemaining()).toBe(0);
  });

  it('reset allows new requests', () => {
    const { check, reset } = useRateLimit('hook-test');
    check();
    check();
    expect(check()).toBe(false);
    reset();
    expect(check()).toBe(true);
  });
});

describe('rateLimit decorator function', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    rateLimiter.configure('decorator-test', { maxRequests: 2, windowMs: 5000, message: 'Custom rate limit message' });
    rateLimiter.reset('decorator-test');
  });

  afterEach(() => {
    vi.useRealTimers();
    rateLimiter.clearAll();
  });

  it('is a function that returns a decorator', () => {
    const decorator = rateLimit('decorator-test');
    expect(typeof decorator).toBe('function');
  });

  it('decorator modifies method descriptor', () => {
    const decorator = rateLimit('decorator-test');
    const originalFn = async () => 'original';
    const descriptor: PropertyDescriptor = { value: originalFn, writable: true, configurable: true };

    const result = decorator({}, 'testMethod', descriptor);
    // Decorator should return modified descriptor
    expect(result).toBeDefined();
    expect(typeof result.value).toBe('function');
    // The wrapped function is different from original
    expect(result.value).not.toBe(originalFn);
  });

  it('wrapped method calls original when within limit', async () => {
    const decorator = rateLimit('decorator-test');
    const originalFn = vi.fn().mockResolvedValue('result');
    const descriptor: PropertyDescriptor = { value: originalFn };

    const result = decorator({}, 'testMethod', descriptor);
    const wrappedFn = result.value;

    const output = await wrappedFn.call({});
    expect(output).toBe('result');
    expect(originalFn).toHaveBeenCalledTimes(1);
  });

  it('wrapped method throws when limit exceeded', async () => {
    const decorator = rateLimit('decorator-test');
    const originalFn = vi.fn().mockResolvedValue('result');
    const descriptor: PropertyDescriptor = { value: originalFn };

    const result = decorator({}, 'testMethod', descriptor);
    const wrappedFn = result.value;

    await wrappedFn.call({});
    await wrappedFn.call({});
    // Third call should be rate limited
    await expect(wrappedFn.call({})).rejects.toThrow('Custom rate limit message');
    expect(originalFn).toHaveBeenCalledTimes(2); // Only called twice
  });
});
