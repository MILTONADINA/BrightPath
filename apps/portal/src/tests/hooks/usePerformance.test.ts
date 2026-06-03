/**
 * Tests for usePerformance hook
 * Exports: useDebounce, useThrottle, usePagination
 * Pure React hooks — no QueryClientProvider needed.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useDebounce, useThrottle, usePagination } from '@/hooks/usePerformance';

describe('usePerformance hooks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  describe('useDebounce', () => {
    it('delays the callback invocation by the specified delay', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useDebounce(callback, 300));

      act(() => {
        result.current('hello');
      });

      expect(callback).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('hello');
    });

    it('cancels previous call when invoked again before delay expires', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useDebounce(callback, 300));

      act(() => {
        result.current('first');
        vi.advanceTimersByTime(100);
        result.current('second');
        vi.advanceTimersByTime(300);
      });

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('second');
    });

    it('fires multiple times for separate invocations each after their delay', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useDebounce(callback, 200));

      act(() => {
        result.current('a');
        vi.advanceTimersByTime(200);
        result.current('b');
        vi.advanceTimersByTime(200);
      });

      expect(callback).toHaveBeenCalledTimes(2);
    });

    it('passes all arguments through to the callback', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useDebounce(callback, 100));

      act(() => {
        result.current('arg1', 'arg2', 42);
        vi.advanceTimersByTime(100);
      });

      expect(callback).toHaveBeenCalledWith('arg1', 'arg2', 42);
    });
  });

  // ---------------------------------------------------------------------------
  // NOTE: useThrottle initialises lastRun to Date.now() at hook creation time.
  // With fake timers, the clock is frozen at 0. We must advance time past the
  // delay before the first call fires, because the condition is:
  //   now - lastRun.current >= delay  →  0 - 0 >= delay  →  false initially.
  describe('useThrottle', () => {
    it('invokes callback once the delay window has elapsed', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useThrottle(callback, 300));

      act(() => {
        // Advance past the initial delay so the window has expired
        vi.advanceTimersByTime(300);
        result.current('first');
      });

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('first');
    });

    it('suppresses calls that arrive within the throttle window', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useThrottle(callback, 500));

      act(() => {
        vi.advanceTimersByTime(500); // open the window
        result.current('a'); // fires
        vi.advanceTimersByTime(100); // still within window
        result.current('b'); // suppressed
        vi.advanceTimersByTime(100); // still within window
        result.current('c'); // suppressed
      });

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('a');
    });

    it('allows a second call after the throttle window has fully passed', () => {
      const callback = vi.fn();
      const { result } = renderHook(() => useThrottle(callback, 300));

      act(() => {
        vi.advanceTimersByTime(300); // open the initial window
        result.current('first');
        vi.advanceTimersByTime(300); // open the next window
        result.current('second');
      });

      expect(callback).toHaveBeenCalledTimes(2);
      expect(callback).toHaveBeenNthCalledWith(1, 'first');
      expect(callback).toHaveBeenNthCalledWith(2, 'second');
    });
  });

  // ---------------------------------------------------------------------------
  describe('usePagination', () => {
    const data = Array.from({ length: 55 }, (_, i) => i + 1);

    it('returns first page of data by default', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      expect(result.current.currentPage).toBe(1);
      expect(result.current.paginatedData).toHaveLength(20);
      expect(result.current.paginatedData[0]).toBe(1);
      expect(result.current.paginatedData[19]).toBe(20);
    });

    it('calculates totalPages correctly', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      // 55 items, 20 per page → 3 pages
      expect(result.current.totalPages).toBe(3);
    });

    it('navigates to next page with setCurrentPage', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      act(() => {
        result.current.setCurrentPage(2);
      });

      expect(result.current.currentPage).toBe(2);
      expect(result.current.paginatedData[0]).toBe(21);
      expect(result.current.paginatedData[19]).toBe(40);
    });

    it('hasNextPage is false on last page', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      act(() => {
        result.current.setCurrentPage(3);
      });

      expect(result.current.hasNextPage).toBe(false);
      expect(result.current.paginatedData).toHaveLength(15); // 55 - 40
    });

    it('hasPreviousPage is false on first page', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      expect(result.current.hasPreviousPage).toBe(false);
    });

    it('hasPreviousPage is true after navigating away from page 1', () => {
      const { result } = renderHook(() => usePagination(data, 20));

      act(() => {
        result.current.setCurrentPage(2);
      });

      expect(result.current.hasPreviousPage).toBe(true);
    });

    it('returns empty array when data is undefined', () => {
      const { result } = renderHook(() => usePagination(undefined, 20));

      expect(result.current.paginatedData).toEqual([]);
      expect(result.current.totalPages).toBe(0);
    });

    it('uses default pageSize of 20 when not specified', () => {
      const { result } = renderHook(() => usePagination(data));

      expect(result.current.paginatedData).toHaveLength(20);
    });
  });
});
