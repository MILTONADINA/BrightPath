/**
 * Tests for lib/rate-limiter-client.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock dependencies before importing the module under test. The record store
// (rate-limit-store.ts) is the real in-memory one: nothing is persisted.
vi.mock('@/lib/config', () => ({
  getConfig: vi.fn(() => ({
    rateLimit: {
      maxRequests: 10,
      windowMs: 60000,
    },
  })),
}));

import { rateLimiter } from '@/lib/rate-limiter-client';

describe('ClientRateLimiter', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await rateLimiter.clearAll();
  });

  afterEach(async () => {
    await rateLimiter.clearAll();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  // ── isAllowed ──────────────────────────────────────────────────────────────

  describe('isAllowed', () => {
    it('allows the first request', async () => {
      expect(await rateLimiter.isAllowed('action', 5, 60_000)).toBe(true);
    });

    it('allows requests up to the limit', async () => {
      for (let i = 0; i < 3; i++) {
        expect(await rateLimiter.isAllowed('action2', 3, 60_000)).toBe(true);
      }
    });

    it('blocks the request that exceeds the limit', async () => {
      for (let i = 0; i < 3; i++) {
        await rateLimiter.isAllowed('action3', 3, 60_000);
      }
      expect(await rateLimiter.isAllowed('action3', 3, 60_000)).toBe(false);
    });

    it('resets count after the window expires', async () => {
      await rateLimiter.isAllowed('action4', 1, 60_000);
      expect(await rateLimiter.isAllowed('action4', 1, 60_000)).toBe(false);

      // Advance past the window
      vi.advanceTimersByTime(61_000);
      expect(await rateLimiter.isAllowed('action4', 1, 60_000)).toBe(true);
    });

    it('uses config defaults when maxRequests/windowMs not provided', async () => {
      // Config mock returns maxRequests=10, windowMs=60000
      for (let i = 0; i < 10; i++) {
        expect(await rateLimiter.isAllowed('default-key')).toBe(true);
      }
      expect(await rateLimiter.isAllowed('default-key')).toBe(false);
    });

    it('isolates different keys independently', async () => {
      await rateLimiter.isAllowed('key-a', 1, 60_000);
      expect(await rateLimiter.isAllowed('key-a', 1, 60_000)).toBe(false);
      expect(await rateLimiter.isAllowed('key-b', 1, 60_000)).toBe(true);
    });
  });

  // ── getRemaining ───────────────────────────────────────────────────────────

  describe('getRemaining', () => {
    it('returns full limit when no requests have been made', async () => {
      expect(await rateLimiter.getRemaining('fresh', 5)).toBe(5);
    });

    it('decrements remaining after each allowed request', async () => {
      await rateLimiter.isAllowed('rem', 5, 60_000);
      expect(await rateLimiter.getRemaining('rem', 5)).toBe(4);
      await rateLimiter.isAllowed('rem', 5, 60_000);
      expect(await rateLimiter.getRemaining('rem', 5)).toBe(3);
    });

    it('never returns a negative value', async () => {
      for (let i = 0; i < 10; i++) await rateLimiter.isAllowed('neg', 3, 60_000);
      expect(await rateLimiter.getRemaining('neg', 3)).toBe(0);
    });

    it('returns full limit after window expires', async () => {
      await rateLimiter.isAllowed('exp', 5, 60_000);
      vi.advanceTimersByTime(61_000);
      expect(await rateLimiter.getRemaining('exp', 5)).toBe(5);
    });
  });

  // ── getResetTime ───────────────────────────────────────────────────────────

  describe('getResetTime', () => {
    it('returns 0 when no record exists', async () => {
      expect(await rateLimiter.getResetTime('no-record')).toBe(0);
    });

    it('returns a positive ms value after a request is made', async () => {
      await rateLimiter.isAllowed('reset', 5, 60_000);
      const resetTime = await rateLimiter.getResetTime('reset');
      expect(resetTime).toBeGreaterThan(0);
      expect(resetTime).toBeLessThanOrEqual(60_000);
    });

    it('returns 0 after window has elapsed', async () => {
      await rateLimiter.isAllowed('elapsed', 5, 60_000);
      vi.advanceTimersByTime(61_000);
      expect(await rateLimiter.getResetTime('elapsed')).toBe(0);
    });
  });

  // ── reset ─────────────────────────────────────────────────────────────────

  describe('reset', () => {
    it('clears the record so the next request is allowed again', async () => {
      for (let i = 0; i < 3; i++) await rateLimiter.isAllowed('rst', 3, 60_000);
      expect(await rateLimiter.isAllowed('rst', 3, 60_000)).toBe(false);

      await rateLimiter.reset('rst');
      expect(await rateLimiter.isAllowed('rst', 3, 60_000)).toBe(true);
    });
  });

  // ── clearAll ──────────────────────────────────────────────────────────────

  describe('clearAll', () => {
    it('removes all rate_limit_ prefixed entries', async () => {
      await rateLimiter.isAllowed('x', 5, 60_000);
      await rateLimiter.isAllowed('y', 5, 60_000);
      await rateLimiter.clearAll();
      expect(await rateLimiter.getRemaining('x', 5)).toBe(5);
      expect(await rateLimiter.getRemaining('y', 5)).toBe(5);
    });
  });
});
