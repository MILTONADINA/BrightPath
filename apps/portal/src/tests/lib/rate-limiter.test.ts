import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rateLimiter } from '@/lib/rate-limiter-client';
import { secureStorage } from '@/lib/secure-storage';

// Mock secureStorage
vi.mock('@/lib/secure-storage', () => ({
  secureStorage: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  },
}));

describe('rateLimiter', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.clearAllMocks();

    // Mock secureStorage to use in-memory storage
    const storage: Record<string, { value: unknown; expiresAt?: number }> = {};
    vi.mocked(secureStorage.getItem).mockImplementation(async (key: string) => {
      const item = storage[key];
      if (!item) return null;
      if (item.expiresAt && Date.now() > item.expiresAt) {
        delete storage[key];
        return null;
      }
      return item.value as unknown;
    });
    vi.mocked(secureStorage.setItem).mockImplementation(async (key: string, value: unknown, ttlMinutes?: number) => {
      const expiresAt = ttlMinutes ? Date.now() + ttlMinutes * 60000 : undefined;
      storage[key] = { value, expiresAt };
    });
    vi.mocked(secureStorage.removeItem).mockImplementation(async (key: string) => {
      delete storage[key];
    });
    vi.mocked(secureStorage.clear).mockImplementation(async (prefix = "") => {
      Object.keys(storage).forEach(key => {
        if (key.startsWith(prefix)) {
          delete storage[key];
        }
      });
    });

    await rateLimiter.clearAll();
  });

  afterEach(async () => {
    await rateLimiter.clearAll();
    vi.useRealTimers();
  });

  describe('isAllowed', () => {
    it('should allow first request', async () => {
      const allowed = await rateLimiter.isAllowed('test-action', 5, 60000);
      expect(allowed).toBe(true);
    });

    it('should track request count correctly', async () => {
      const maxRequests = 3;
      const windowMs = 60000;

      // Wait for each operation to complete
      const result1 = await rateLimiter.isAllowed('count-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      const result2 = await rateLimiter.isAllowed('count-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      const result3 = await rateLimiter.isAllowed('count-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      const result4 = await rateLimiter.isAllowed('count-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));

      expect(result1).toBe(true);
      expect(result2).toBe(true);
      expect(result3).toBe(true);
      expect(result4).toBe(false); // Exceeds limit
    });

    it('should reset after time window expires', async () => {
      const maxRequests = 2;
      const windowMs = 60000; // 1 minute

      await rateLimiter.isAllowed('window-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      await rateLimiter.isAllowed('window-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));

      // Third should be blocked
      const blocked = await rateLimiter.isAllowed('window-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      expect(blocked).toBe(false);

      // Advance time past window (using fake timers)
      vi.advanceTimersByTime(windowMs + 1000);

      // Should be allowed again (window expired, so new record is created)
      const allowed = await rateLimiter.isAllowed('window-test', maxRequests, windowMs);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      expect(allowed).toBe(true);
    });
  });

  describe('getRemaining', () => {
    it('should return max requests when no requests made', async () => {
      const remaining = await rateLimiter.getRemaining('unused-action', 10);
      await vi.runAllTimersAsync();
      expect(remaining).toBe(10);
    });

    it('should decrease remaining count after requests', async () => {
      const maxRequests = 5;
      await rateLimiter.isAllowed('remaining-test', maxRequests, 60000);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      await rateLimiter.isAllowed('remaining-test', maxRequests, 60000);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));

      const remaining = await rateLimiter.getRemaining('remaining-test', maxRequests);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      expect(remaining).toBe(3);
    });

    it('should return 0 when limit exceeded', async () => {
      const maxRequests = 2;
      await rateLimiter.isAllowed('exceeded-test', maxRequests, 60000);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      await rateLimiter.isAllowed('exceeded-test', maxRequests, 60000);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      await rateLimiter.isAllowed('exceeded-test', maxRequests, 60000);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));

      const remaining = await rateLimiter.getRemaining('exceeded-test', maxRequests);
      await new Promise<void>(resolve => queueMicrotask(() => resolve()));
      expect(remaining).toBe(0);
    });
  });

  describe('getResetTime', () => {
    it('should return 0 for unused keys', async () => {
      const resetTime = await rateLimiter.getResetTime('unused-reset');
      expect(resetTime).toBe(0);
    });

    it('should return positive time for active rate limit', async () => {
      vi.useFakeTimers();
      const now = Date.now();
      vi.setSystemTime(now);

      await rateLimiter.isAllowed('reset-time-test', 5, 60000);

      const resetTime = await rateLimiter.getResetTime('reset-time-test');
      expect(resetTime).toBeGreaterThan(0);
      expect(resetTime).toBeLessThanOrEqual(60000);

      vi.useRealTimers();
    });
  });

  describe('reset', () => {
    it('should reset rate limit for specific key', async () => {
      await rateLimiter.isAllowed('reset-test', 1, 60000);

      // Should be blocked
      let allowed = await rateLimiter.isAllowed('reset-test', 1, 60000);
      expect(allowed).toBe(false);

      // Reset the key
      await rateLimiter.reset('reset-test');

      // Should be allowed again
      allowed = await rateLimiter.isAllowed('reset-test', 1, 60000);
      expect(allowed).toBe(true);
    });
  });

  describe('clearAll', () => {
    it('should clear all rate limits', async () => {
      await rateLimiter.isAllowed('action1', 1, 60000);
      await rateLimiter.isAllowed('action2', 1, 60000);

      await rateLimiter.clearAll();

      const allowed1 = await rateLimiter.isAllowed('action1', 1, 60000);
      const allowed2 = await rateLimiter.isAllowed('action2', 1, 60000);

      expect(allowed1).toBe(true);
      expect(allowed2).toBe(true);
    });
  });

  describe('isolation', () => {
    it('should keep different keys isolated', async () => {
      await rateLimiter.isAllowed('action-a', 1, 60000);
      await rateLimiter.isAllowed('action-a', 1, 60000); // Blocked

      const allowedA = await rateLimiter.isAllowed('action-a', 1, 60000);
      const allowedB = await rateLimiter.isAllowed('action-b', 1, 60000);

      expect(allowedA).toBe(false);
      expect(allowedB).toBe(true);
    });
  });
});
