import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

const { mockRateLimiter } = vi.hoisted(() => ({
  mockRateLimiter: {
    isAllowed: vi.fn().mockResolvedValue(true),
    getRemaining: vi.fn().mockResolvedValue(5),
    getResetTime: vi.fn().mockResolvedValue(0),
    reset: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/rate-limiter-client', () => ({
  rateLimiter: mockRateLimiter,
}));

import { useRateLimiter } from '@/hooks/useRateLimiter';
import { toast } from 'sonner';

describe('useRateLimiter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimiter.isAllowed.mockResolvedValue(true);
    mockRateLimiter.getRemaining.mockResolvedValue(5);
    mockRateLimiter.getResetTime.mockResolvedValue(0);
    mockRateLimiter.reset.mockResolvedValue(undefined);
  });

  describe('initialization', () => {
    it('returns checkLimit, remaining, and reset', async () => {
      const { result } = renderHook(() =>
        useRateLimiter({ key: 'test-action', maxRequests: 10, windowMs: 60000 })
      );

      expect(result.current).toHaveProperty('checkLimit');
      expect(result.current).toHaveProperty('remaining');
      expect(result.current).toHaveProperty('reset');
    });

    it('fetches remaining count on mount', async () => {
      mockRateLimiter.getRemaining.mockResolvedValue(7);

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'test-action', maxRequests: 10 })
      );

      // after the async effect settles
      await act(async () => {});
      expect(mockRateLimiter.getRemaining).toHaveBeenCalledWith('test-action', 10);
      expect(result.current.remaining).toBe(7);
    });

    it('initializes remaining to 0 before first async resolution', () => {
      // Mock never resolves immediately
      mockRateLimiter.getRemaining.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'pending-key' })
      );

      expect(result.current.remaining).toBe(0);
    });
  });

  describe('checkLimit', () => {
    it('returns true when request is allowed', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(true);
      mockRateLimiter.getRemaining.mockResolvedValue(4);

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'api-call', maxRequests: 5, windowMs: 60000 })
      );

      let allowed: boolean | undefined;
      await act(async () => {
        allowed = await result.current.checkLimit();
      });

      expect(allowed).toBe(true);
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('returns false and shows toast when rate limit exceeded', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(false);
      mockRateLimiter.getResetTime.mockResolvedValue(3000);
      mockRateLimiter.getRemaining.mockResolvedValue(0);

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'limited-action', maxRequests: 5 })
      );

      let allowed: boolean | undefined;
      await act(async () => {
        allowed = await result.current.checkLimit();
      });

      expect(allowed).toBe(false);
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Rate limit exceeded')
      );
    });

    it('calls onLimit callback when rate limit exceeded', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(false);
      mockRateLimiter.getResetTime.mockResolvedValue(5000);
      mockRateLimiter.getRemaining.mockResolvedValue(0);

      const onLimit = vi.fn();

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'limited-action', onLimit })
      );

      await act(async () => {
        await result.current.checkLimit();
      });

      expect(onLimit).toHaveBeenCalledOnce();
    });

    it('does not call onLimit when allowed', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(true);
      const onLimit = vi.fn();

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'ok-action', onLimit })
      );

      await act(async () => {
        await result.current.checkLimit();
      });

      expect(onLimit).not.toHaveBeenCalled();
    });

    it('updates remaining after checkLimit', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(true);
      mockRateLimiter.getRemaining
        .mockResolvedValueOnce(5)  // initial mount
        .mockResolvedValueOnce(4); // after check

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'counter-key', maxRequests: 5 })
      );

      await act(async () => {
        await result.current.checkLimit();
      });

      expect(result.current.remaining).toBe(4);
    });

    it('includes reset seconds in toast message', async () => {
      mockRateLimiter.isAllowed.mockResolvedValue(false);
      mockRateLimiter.getResetTime.mockResolvedValue(7500); // 7.5s => ceil = 8s

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'key' })
      );

      await act(async () => {
        await result.current.checkLimit();
      });

      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('8 seconds'));
    });
  });

  describe('reset', () => {
    it('calls rateLimiter.reset with the key', async () => {
      const { result } = renderHook(() =>
        useRateLimiter({ key: 'reset-key', maxRequests: 10 })
      );

      await act(async () => {
        await result.current.reset();
      });

      expect(mockRateLimiter.reset).toHaveBeenCalledWith('reset-key');
    });

    it('updates remaining after reset', async () => {
      mockRateLimiter.getRemaining
        .mockResolvedValueOnce(0)   // mount
        .mockResolvedValueOnce(10); // after reset

      const { result } = renderHook(() =>
        useRateLimiter({ key: 'reset-key', maxRequests: 10 })
      );

      await act(async () => {
        await result.current.reset();
      });

      expect(result.current.remaining).toBe(10);
    });
  });

  describe('key changes', () => {
    it('re-fetches remaining when key changes', async () => {
      const { rerender } = renderHook(
        ({ key }: { key: string }) => useRateLimiter({ key, maxRequests: 5 }),
        { initialProps: { key: 'key-a' } }
      );

      await act(async () => {});
      vi.clearAllMocks();
      mockRateLimiter.getRemaining.mockResolvedValue(3);

      rerender({ key: 'key-b' });
      await act(async () => {});

      expect(mockRateLimiter.getRemaining).toHaveBeenCalledWith('key-b', 5);
    });
  });
});
