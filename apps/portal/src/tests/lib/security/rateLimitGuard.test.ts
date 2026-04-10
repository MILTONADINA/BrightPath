/**
 * Tests for lib/security/rateLimitGuard.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/monitoring/errorReporting', () => ({
  errorReporter: { reportError: vi.fn() },
}));

// Mock RateLimiter so we can control isAllowed results
const mockIsAllowed = vi.fn();

vi.mock('@/lib/rate-limiter', () => ({
  RateLimiter: class {
    constructor(public key: string, public max: number, public window: number) {}
    isAllowed = mockIsAllowed;
    createdAt = Date.now();
  },
}));

import {
  rateLimitGuard,
  checkLoginRateLimit,
  checkAPIRateLimit,
  checkPaymentRateLimit,
  checkFileUploadRateLimit,
  checkSMSRateLimit,
  checkEmailRateLimit,
  RateLimitExceededError,
} from '@/lib/security/rateLimitGuard';

const ALLOWED_RESULT = {
  allowed: true,
  remaining: 9,
  resetAt: new Date(Date.now() + 60_000),
};

const BLOCKED_RESULT = {
  allowed: false,
  remaining: 0,
  resetAt: new Date(Date.now() + 60_000),
};

describe('rateLimitGuard.checkRateLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAllowed.mockResolvedValue(ALLOWED_RESULT);
  });

  it('throws for unknown rule names', async () => {
    await expect(
      rateLimitGuard.checkRateLimit('nonexistent_rule', { ip: '1.2.3.4' }),
    ).rejects.toThrow("Rate limit rule 'nonexistent_rule' not found");
  });

  it('returns allowed result for login rule', async () => {
    const result = await rateLimitGuard.checkRateLimit('login', { ip: '1.2.3.4' });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(9);
    expect(result.rule).toBe('login');
  });

  it('returns blocked result and sets retryAfter when limit exceeded', async () => {
    mockIsAllowed.mockResolvedValue(BLOCKED_RESULT);
    const result = await rateLimitGuard.checkRateLimit('login', { ip: '1.2.3.4' });
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
  });

  it('returns undefined retryAfter when allowed', async () => {
    const result = await rateLimitGuard.checkRateLimit('login', { ip: '1.2.3.4' });
    expect(result.retryAfter).toBeUndefined();
  });
});

describe('rateLimitGuard.getRateLimitStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAllowed.mockResolvedValue(ALLOWED_RESULT);
  });

  it('throws for unknown rule', async () => {
    await expect(
      rateLimitGuard.getRateLimitStatus('bad_rule', {}),
    ).rejects.toThrow("Rate limit rule 'bad_rule' not found");
  });

  it('returns full quota when no limiter exists for key yet', async () => {
    // Use a unique context to guarantee no limiter exists
    const status = await rateLimitGuard.getRateLimitStatus('password_reset', {
      ip: 'unique-ip-' + Math.random(),
    });
    expect(status.remaining).toBe(3); // password_reset maxRequests = 3
    expect(status.total).toBe(3);
  });
});

describe('rateLimitGuard.resetRateLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAllowed.mockResolvedValue(BLOCKED_RESULT);
  });

  it('throws for unknown rule', async () => {
    await expect(rateLimitGuard.resetRateLimit('bad_rule', {})).rejects.toThrow();
  });

  it('clears the limiter so next check returns full quota', async () => {
    // First populate a limiter
    await rateLimitGuard.checkRateLimit('login', { ip: 'reset-test-ip' });
    // Then reset it
    await rateLimitGuard.resetRateLimit('login', { ip: 'reset-test-ip' });
    // Next status check should return full quota (no limiter found)
    mockIsAllowed.mockResolvedValue(ALLOWED_RESULT);
    const status = await rateLimitGuard.getRateLimitStatus('login', { ip: 'reset-test-ip' });
    expect(status.total).toBe(5); // login maxRequests = 5
  });
});

describe('rateLimitGuard.addRule', () => {
  it('adds a custom rule that can be used immediately', async () => {
    mockIsAllowed.mockResolvedValue(ALLOWED_RESULT);
    rateLimitGuard.addRule('custom_test', {
      name: 'custom_test',
      maxRequests: 100,
      windowMs: 60_000,
    });
    const result = await rateLimitGuard.checkRateLimit('custom_test', { userId: 'u1' });
    expect(result.allowed).toBe(true);
    expect(result.rule).toBe('custom_test');
  });
});

describe('rateLimitGuard.getRules', () => {
  it('returns a copy of the rules map containing pre-defined rules', () => {
    const rules = rateLimitGuard.getRules();
    expect(rules).toHaveProperty('login');
    expect(rules).toHaveProperty('payment');
    expect(rules).toHaveProperty('file_upload');
    expect(rules).toHaveProperty('api_per_user');
  });
});

describe('rateLimitGuard.getStatistics', () => {
  it('returns statistics object with expected shape', () => {
    const stats = rateLimitGuard.getStatistics();
    expect(stats).toHaveProperty('totalLimiters');
    expect(stats).toHaveProperty('activeLimiters');
    expect(Array.isArray(stats.rules)).toBe(true);
    expect(stats.rules).toContain('login');
  });
});

describe('utility functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAllowed.mockResolvedValue(ALLOWED_RESULT);
  });

  it('checkLoginRateLimit calls login rule', async () => {
    const result = await checkLoginRateLimit('1.2.3.4', 'UA');
    expect(result.rule).toBe('login');
  });

  it('checkAPIRateLimit calls api_per_user rule', async () => {
    const result = await checkAPIRateLimit('user-1');
    expect(result.rule).toBe('api_per_user');
  });

  it('checkPaymentRateLimit calls payment rule', async () => {
    const result = await checkPaymentRateLimit('user-1');
    expect(result.rule).toBe('payment');
  });

  it('checkFileUploadRateLimit calls file_upload rule', async () => {
    const result = await checkFileUploadRateLimit('user-1');
    expect(result.rule).toBe('file_upload');
  });

  it('checkSMSRateLimit calls sms_sending rule', async () => {
    const result = await checkSMSRateLimit('tenant-1');
    expect(result.rule).toBe('sms_sending');
  });

  it('checkEmailRateLimit calls email_sending rule', async () => {
    const result = await checkEmailRateLimit('tenant-1');
    expect(result.rule).toBe('email_sending');
  });
});

describe('RateLimitExceededError', () => {
  it('is an instance of Error', () => {
    const err = new RateLimitExceededError('login', 30, 0);
    expect(err).toBeInstanceOf(Error);
  });

  it('has correct name', () => {
    const err = new RateLimitExceededError('login', 30, 0);
    expect(err.name).toBe('RateLimitExceededError');
  });

  it('message includes rule and retryAfter', () => {
    const err = new RateLimitExceededError('login', 30, 0);
    expect(err.message).toContain('login');
    expect(err.message).toContain('30');
  });

  it('exposes rule, retryAfter, and remaining', () => {
    const err = new RateLimitExceededError('payment', 60, 2);
    expect(err.rule).toBe('payment');
    expect(err.retryAfter).toBe(60);
    expect(err.remaining).toBe(2);
  });
});
