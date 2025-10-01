import { describe, it, expect, beforeEach } from 'vitest';
import { rateLimiter } from '@/lib/rateLimiter';

describe('RateLimiter', () => {
  beforeEach(() => {
    rateLimiter.clearAll();
    rateLimiter.configure('test-endpoint', {
      maxRequests: 3,
      windowMs: 1000,
    });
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
    expect(rateLimiter.getRemaining('test-endpoint')).toBe(3);

    rateLimiter.check('test-endpoint');
    expect(rateLimiter.getRemaining('test-endpoint')).toBe(2);

    rateLimiter.check('test-endpoint');
    expect(rateLimiter.getRemaining('test-endpoint')).toBe(1);
  });

  it('resets after window expires', async () => {
    rateLimiter.configure('test-fast', {
      maxRequests: 2,
      windowMs: 100,
    });

    rateLimiter.check('test-fast');
    rateLimiter.check('test-fast');
    expect(rateLimiter.check('test-fast')).toBe(false);

    // Wait for window to expire
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(rateLimiter.check('test-fast')).toBe(true);
  });

  it('resets manually', () => {
    rateLimiter.check('test-endpoint');
    rateLimiter.check('test-endpoint');

    rateLimiter.reset('test-endpoint');

    expect(rateLimiter.getRemaining('test-endpoint')).toBe(3);
  });
});
