/**
 * Gate [75] / feature 80 FR-007: the client rate limiters are a courtesy to
 * the user (the backend throttles for real), so their records are plain
 * counts and timestamps held in memory. They are never "encrypted" with a
 * VITE_ key compiled into the bundle, and nothing (no identifier, no token)
 * is written to browser storage.
 *
 * Exercised through the real paymentRateLimiter (useSubscriptionBilling), the
 * RateLimiter class (RateLimitGuard) and the client rateLimiter
 * (useRateLimiter); nothing under test is mocked.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { paymentRateLimiter, RateLimiter } from '@/lib/rate-limiter';
import { rateLimiter } from '@/lib/rate-limiter-client';
import { readRateLimitRecord } from '@/lib/rate-limit-store';

const INVOICE_ID = 'inv-7f3c-9a21';

function storageDump(): string {
  const entries: string[] = [];
  for (const area of [localStorage, sessionStorage]) {
    for (let i = 0; i < area.length; i++) {
      const key = area.key(i);
      if (key) entries.push(`${key}=${area.getItem(key) ?? ''}`);
    }
  }
  return entries.join('\n');
}

/** Every leaf of a record must be a number: counts and timestamps only. */
function onlyNumbers(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(onlyNumbers);
  if (value && typeof value === 'object') return Object.values(value).every(onlyNumbers);
  return false;
}

describe('client rate-limit records are plain, in-memory courtesy counters', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await paymentRateLimiter.reset(INVOICE_ID);
    await rateLimiter.clearAll();
  });

  afterEach(async () => {
    await paymentRateLimiter.reset(INVOICE_ID);
    await rateLimiter.clearAll();
  });

  it('writes nothing to localStorage or sessionStorage', async () => {
    await paymentRateLimiter.isAllowed(INVOICE_ID);
    await new RateLimiter('payment:user-1', 3, 60_000).isAllowed('payment:user-1');
    await rateLimiter.isAllowed('form_submit', 3, 60_000);

    expect(storageDump()).toBe('');
  });

  it('keeps the payment record readable as plain counts and timestamps', async () => {
    const before = Date.now();
    await paymentRateLimiter.isAllowed(INVOICE_ID);
    await paymentRateLimiter.isAllowed(INVOICE_ID);

    const record = readRateLimitRecord(`rate_limit_payment_${INVOICE_ID}`);
    expect(record).not.toBeNull();
    expect(onlyNumbers(record)).toBe(true);
    expect(JSON.stringify(record)).not.toContain(INVOICE_ID);
    expect(record).toMatchObject({ requests: [expect.any(Number), expect.any(Number)] });
    expect(record && 'lastReset' in record ? record.lastReset : 0).toBeGreaterThanOrEqual(before);
  });

  it('keeps the client (useRateLimiter) record as a plain count and reset time', async () => {
    await rateLimiter.isAllowed('form_submit', 3, 60_000);

    const record = readRateLimitRecord('rate_limit_form_submit');
    expect(onlyNumbers(record)).toBe(true);
    expect(record).toMatchObject({ count: 1, resetAt: expect.any(Number) });
  });

  it('still limits: the payment limiter denies the request after its quota', async () => {
    const limiter = new RateLimiter('quota-check', 2, 60_000);
    await limiter.reset('k');

    expect((await limiter.isAllowed('k')).allowed).toBe(true);
    expect((await limiter.isAllowed('k')).allowed).toBe(true);
    const denied = await limiter.isAllowed('k');
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);
  });

  it('still limits: the client limiter denies after its quota and reports a reset time', async () => {
    expect(await rateLimiter.isAllowed('burst', 2, 60_000)).toBe(true);
    expect(await rateLimiter.isAllowed('burst', 2, 60_000)).toBe(true);
    expect(await rateLimiter.isAllowed('burst', 2, 60_000)).toBe(false);
    expect(await rateLimiter.getResetTime('burst')).toBeGreaterThan(0);
  });
});
