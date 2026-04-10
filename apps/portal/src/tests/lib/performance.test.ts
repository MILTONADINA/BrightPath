/**
 * Tests for performance utility functions
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  debounce,
  throttle,
  memoize,
  batchProcess,
  calculateVisibleRange,
  lazyLoadImage,
  preloadCriticalResources,
} from '@/lib/performance';

describe('debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('delays the function call by the specified wait time', () => {
    const fn = vi.fn();
    const { execute } = debounce(fn, 300);

    execute('hello');
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledWith('hello');
  });

  it('only calls the function once when triggered multiple times in rapid succession', () => {
    const fn = vi.fn();
    const { execute } = debounce(fn, 300);

    execute('a');
    execute('b');
    execute('c');

    vi.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('c');
  });

  it('cancel prevents the pending call', () => {
    const fn = vi.fn();
    const { execute, cancel } = debounce(fn, 300);

    execute('hello');
    cancel();

    vi.advanceTimersByTime(300);
    expect(fn).not.toHaveBeenCalled();
  });

  it('allows subsequent calls after cancel', () => {
    const fn = vi.fn();
    const { execute, cancel } = debounce(fn, 300);

    execute('first');
    cancel();
    execute('second');

    vi.advanceTimersByTime(300);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('second');
  });

  it('resets the timer on each call', () => {
    const fn = vi.fn();
    const { execute } = debounce(fn, 300);

    execute('a');
    vi.advanceTimersByTime(200);
    execute('b');
    vi.advanceTimersByTime(200);
    // Only 200ms passed since last call — not yet triggered
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledWith('b');
  });
});

describe('throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('executes the function immediately on first call', () => {
    const fn = vi.fn();
    const { execute } = throttle(fn, 300);

    execute('first');
    expect(fn).toHaveBeenCalledWith('first');
  });

  it('ignores calls within the throttle window', () => {
    const fn = vi.fn();
    const { execute } = throttle(fn, 300);

    execute('a');
    execute('b');
    execute('c');

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('allows a second call after the throttle period', () => {
    const fn = vi.fn();
    const { execute } = throttle(fn, 300);

    execute('first');
    vi.advanceTimersByTime(300);
    execute('second');

    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(2, 'second');
  });

  it('cancel clears the throttle state', () => {
    const fn = vi.fn();
    const { execute, cancel } = throttle(fn, 300);

    execute('first');
    cancel();
    execute('second');

    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('memoize', () => {
  it('returns the same result for the same arguments', () => {
    const fn = vi.fn((x: unknown) => (x as number) * 2);
    const memoized = memoize(fn);

    expect(memoized(5)).toBe(10);
    expect(memoized(5)).toBe(10);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('computes new results for different arguments', () => {
    const fn = vi.fn((x: unknown) => (x as number) * 3);
    const memoized = memoize(fn);

    expect(memoized(2)).toBe(6);
    expect(memoized(4)).toBe(12);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('caches results by serialized argument key', () => {
    const fn = vi.fn((a: unknown, b: unknown) => (a as number) + (b as number));
    const memoized = memoize(fn);

    memoized(1, 2);
    memoized(1, 2);
    memoized(2, 1);

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('handles object arguments', () => {
    const fn = vi.fn((obj: unknown) => (obj as { value: number }).value * 2);
    const memoized = memoize(fn);

    expect(memoized({ value: 5 })).toBe(10);
    expect(memoized({ value: 5 })).toBe(10);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('batchProcess', () => {
  it('processes all items and returns results', async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await batchProcess(items, async (n) => n * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  it('processes in batches of the specified size', async () => {
    const calls: number[] = [];
    const processor = async (n: number) => {
      calls.push(n);
      return n;
    };

    const items = [1, 2, 3, 4, 5];
    await batchProcess(items, processor, 2);

    expect(calls).toHaveLength(5);
  });

  it('uses default batch size of 10', async () => {
    const items = Array.from({ length: 25 }, (_, i) => i + 1);
    const results = await batchProcess(items, async (n) => n);
    expect(results).toHaveLength(25);
  });

  it('handles empty array', async () => {
    const results = await batchProcess([], async (n) => n);
    expect(results).toEqual([]);
  });

  it('propagates errors from the processor', async () => {
    const items = [1, 2, 3];
    await expect(
      batchProcess(items, async (n) => {
        if (n === 2) throw new Error('Processing error');
        return n;
      })
    ).rejects.toThrow('Processing error');
  });
});

describe('calculateVisibleRange', () => {
  it('returns the correct range for scrollTop = 0', () => {
    const range = calculateVisibleRange(0, 600, 50, 100);
    expect(range.start).toBe(0);
    expect(range.end).toBeGreaterThan(0);
  });

  it('calculates start based on scrollTop and item height', () => {
    // scrollTop=500, itemHeight=50 → raw start = 10, with -1 buffer = 9 (min 0)
    const range = calculateVisibleRange(500, 600, 50, 100);
    expect(range.start).toBe(9);
  });

  it('does not go below 0 for start', () => {
    const range = calculateVisibleRange(0, 600, 50, 100);
    expect(range.start).toBeGreaterThanOrEqual(0);
  });

  it('does not exceed totalItems for end', () => {
    // Very large scrollTop
    const range = calculateVisibleRange(10000, 600, 50, 10);
    expect(range.end).toBeLessThanOrEqual(10);
  });

  it('returns full range when container fits all items', () => {
    const range = calculateVisibleRange(0, 1000, 50, 5);
    expect(range.end).toBe(5);
  });

  it('buffers one item above the visible area (start - 1)', () => {
    // scrollTop=200, itemHeight=50 → floor(200/50)=4, buffered start=3
    const range = calculateVisibleRange(200, 600, 50, 100);
    expect(range.start).toBe(3);
  });
});

describe('lazyLoadImage', () => {
  it('observes the image element', () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    const unobserve = vi.fn();

    class MockIntersectionObserver {
      observe = observe;
      disconnect = disconnect;
      unobserve = unobserve;
      constructor(_callback: IntersectionObserverCallback) {}
    }
    globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;

    const img = document.createElement('img');
    img.dataset.src = 'https://example.com/photo.jpg';

    const cleanup = lazyLoadImage(img);
    expect(observe).toHaveBeenCalledWith(img);

    // Call cleanup
    cleanup();
    expect(disconnect).toHaveBeenCalled();
  });

  it('returns a disconnect cleanup function', () => {
    const disconnect = vi.fn();

    class MockIntersectionObserver {
      observe = vi.fn();
      disconnect = disconnect;
      unobserve = vi.fn();
      constructor(_callback: IntersectionObserverCallback) {}
    }
    globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;

    const img = document.createElement('img');
    const cleanup = lazyLoadImage(img);
    expect(typeof cleanup).toBe('function');
    cleanup();
    expect(disconnect).toHaveBeenCalled();
  });
});

describe('preloadCriticalResources', () => {
  it('creates link elements for each URL', () => {
    const appendSpy = vi.spyOn(document.head, 'appendChild').mockImplementation(() => document.head);

    preloadCriticalResources(['/app.js', '/styles.css']);
    expect(appendSpy).toHaveBeenCalledTimes(2);

    appendSpy.mockRestore();
  });

  it('sets rel="preload" on link elements', () => {
    const created: HTMLLinkElement[] = [];
    const appendSpy = vi.spyOn(document.head, 'appendChild').mockImplementation((el) => {
      created.push(el as HTMLLinkElement);
      return el;
    });

    preloadCriticalResources(['/app.js']);
    expect(created[0].rel).toBe('preload');

    appendSpy.mockRestore();
  });

  it('sets as="style" for CSS files', () => {
    const created: HTMLLinkElement[] = [];
    vi.spyOn(document.head, 'appendChild').mockImplementation((el) => {
      created.push(el as HTMLLinkElement);
      return el;
    });

    preloadCriticalResources(['/main.css']);
    expect(created[0].as).toBe('style');

    vi.restoreAllMocks();
  });

  it('sets as="script" for JS files', () => {
    const created: HTMLLinkElement[] = [];
    vi.spyOn(document.head, 'appendChild').mockImplementation((el) => {
      created.push(el as HTMLLinkElement);
      return el;
    });

    preloadCriticalResources(['/bundle.js']);
    expect(created[0].as).toBe('script');

    vi.restoreAllMocks();
  });

  it('handles empty URLs array', () => {
    const appendSpy = vi.spyOn(document.head, 'appendChild');
    preloadCriticalResources([]);
    expect(appendSpy).not.toHaveBeenCalled();
    appendSpy.mockRestore();
  });
});
