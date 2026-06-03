import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Mock window.matchMedia before importing the hook
const createMockMediaQuery = (matches: boolean) => ({
  matches,
  media: '',
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
});

let mockMatchMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  mockMatchMedia = vi.fn().mockImplementation(() => createMockMediaQuery(false));
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: mockMatchMedia,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

import { useMediaQuery, useIsMobile, useIsTablet, useIsDesktop } from '@/hooks/useMediaQuery';

describe('useMediaQuery', () => {
  it('returns false initially when media does not match', () => {
    mockMatchMedia.mockImplementation(() => createMockMediaQuery(false));
    const { result } = renderHook(() => useMediaQuery('(max-width: 767px)'));
    expect(result.current).toBe(false);
  });

  it('returns true initially when media matches', () => {
    mockMatchMedia.mockImplementation(() => createMockMediaQuery(true));
    const { result } = renderHook(() => useMediaQuery('(max-width: 767px)'));
    expect(result.current).toBe(true);
  });

  it('returns a boolean', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 1024px)'));
    expect(typeof result.current).toBe('boolean');
  });

  it('adds an event listener for changes', () => {
    const mockMQ = createMockMediaQuery(false);
    mockMatchMedia.mockImplementation(() => mockMQ);
    renderHook(() => useMediaQuery('(max-width: 767px)'));
    expect(mockMQ.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('removes the event listener on unmount', () => {
    const mockMQ = createMockMediaQuery(false);
    mockMatchMedia.mockImplementation(() => mockMQ);
    const { unmount } = renderHook(() => useMediaQuery('(max-width: 767px)'));
    unmount();
    expect(mockMQ.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('updates when media query event fires', () => {
    let capturedListener: ((e: MediaQueryListEvent) => void) | null = null;
    const mockMQ = {
      ...createMockMediaQuery(false),
      addEventListener: vi.fn((_, listener) => { capturedListener = listener; }),
    };
    mockMatchMedia.mockImplementation(() => mockMQ);
    const { result } = renderHook(() => useMediaQuery('(max-width: 767px)'));
    expect(result.current).toBe(false);
    act(() => {
      capturedListener?.({ matches: true } as MediaQueryListEvent);
    });
    expect(result.current).toBe(true);
  });
});

describe('useIsMobile', () => {
  it('returns boolean', () => {
    const { result } = renderHook(() => useIsMobile());
    expect(typeof result.current).toBe('boolean');
  });

  it('queries the correct breakpoint', () => {
    renderHook(() => useIsMobile());
    expect(mockMatchMedia).toHaveBeenCalledWith('(max-width: 767px)');
  });
});

describe('useIsTablet', () => {
  it('returns boolean', () => {
    const { result } = renderHook(() => useIsTablet());
    expect(typeof result.current).toBe('boolean');
  });

  it('queries the tablet breakpoint range', () => {
    renderHook(() => useIsTablet());
    expect(mockMatchMedia).toHaveBeenCalledWith('(min-width: 768px) and (max-width: 1023px)');
  });
});

describe('useIsDesktop', () => {
  it('returns boolean', () => {
    const { result } = renderHook(() => useIsDesktop());
    expect(typeof result.current).toBe('boolean');
  });

  it('queries the desktop breakpoint', () => {
    renderHook(() => useIsDesktop());
    expect(mockMatchMedia).toHaveBeenCalledWith('(min-width: 1024px)');
  });

  it('returns true when desktop media matches', () => {
    mockMatchMedia.mockImplementation(() => createMockMediaQuery(true));
    const { result } = renderHook(() => useIsDesktop());
    expect(result.current).toBe(true);
  });
});
