import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// IntersectionObserver is not available in jsdom — provide a mock
const observeMock = vi.fn();
const unobserveMock = vi.fn();
const disconnectMock = vi.fn();

beforeAll(() => {
  global.IntersectionObserver = vi.fn().mockImplementation((callback) => ({
    observe: observeMock,
    unobserve: unobserveMock,
    disconnect: disconnectMock,
    // expose callback for manual triggering in tests if needed
    _cb: callback,
  }));
});

afterAll(() => {
  vi.restoreAllMocks();
});

import { useIntersectionObserver } from '@/hooks/useIntersectionObserver';

describe('useIntersectionObserver', () => {
  it('returns targetRef and isIntersecting', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    expect(result.current).toBeDefined();
    expect('targetRef' in result.current).toBe(true);
    expect('isIntersecting' in result.current).toBe(true);
  });

  it('isIntersecting starts as false', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    expect(result.current.isIntersecting).toBe(false);
  });

  it('accepts threshold and rootMargin options', () => {
    const { result } = renderHook(() =>
      useIntersectionObserver({ threshold: 0.5, rootMargin: '10px' })
    );
    expect(result.current).toBeDefined();
    expect(result.current.isIntersecting).toBe(false);
  });

  it('targetRef is a ref object', () => {
    const { result } = renderHook(() => useIntersectionObserver());
    expect(result.current.targetRef).toHaveProperty('current');
  });
});
