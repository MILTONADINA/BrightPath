import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useResponsive } from '@/hooks/useResponsive';

// Helper to simulate window resize
function setWindowWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: 800,
  });
}

function triggerResize() {
  window.dispatchEvent(new Event('resize'));
}

describe('useResponsive', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    setWindowWidth(1280); // default desktop
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('return shape', () => {
    it('returns all expected fields', () => {
      const { result } = renderHook(() => useResponsive());

      expect(result.current).toHaveProperty('windowSize');
      expect(result.current).toHaveProperty('isMobile');
      expect(result.current).toHaveProperty('isTablet');
      expect(result.current).toHaveProperty('isTabletLandscape');
      expect(result.current).toHaveProperty('isDesktop');
      expect(result.current).toHaveProperty('breakpoints');
    });

    it('windowSize has width and height', () => {
      const { result } = renderHook(() => useResponsive());

      expect(result.current.windowSize).toHaveProperty('width');
      expect(result.current.windowSize).toHaveProperty('height');
    });
  });

  describe('mobile detection (width < 768)', () => {
    it('isMobile=true when width is 375', () => {
      setWindowWidth(375);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isMobile).toBe(true);
    });

    it('isMobile=false when width is 768', () => {
      setWindowWidth(768);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isMobile).toBe(false);
    });

    it('isMobile=true for Galaxy A03 width (360)', () => {
      setWindowWidth(360);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isMobile).toBe(true);
    });
  });

  describe('tablet detection (768 <= width < 1024)', () => {
    it('isTablet=true at 768', () => {
      setWindowWidth(768);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTablet).toBe(true);
    });

    it('isTablet=true at 900', () => {
      setWindowWidth(900);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTablet).toBe(true);
    });

    it('isTablet=false at 1024', () => {
      setWindowWidth(1024);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTablet).toBe(false);
    });

    it('isTablet=false at 375 (mobile)', () => {
      setWindowWidth(375);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTablet).toBe(false);
    });
  });

  describe('tabletLandscape detection (1024 <= width < 1280)', () => {
    it('isTabletLandscape=true at 1024', () => {
      setWindowWidth(1024);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTabletLandscape).toBe(true);
    });

    it('isTabletLandscape=true at 1100', () => {
      setWindowWidth(1100);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTabletLandscape).toBe(true);
    });

    it('isTabletLandscape=false at 1280', () => {
      setWindowWidth(1280);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isTabletLandscape).toBe(false);
    });
  });

  describe('desktop detection (width >= 1024)', () => {
    it('isDesktop=true at 1024', () => {
      setWindowWidth(1024);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isDesktop).toBe(true);
    });

    it('isDesktop=true at 1920', () => {
      setWindowWidth(1920);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isDesktop).toBe(true);
    });

    it('isDesktop=false at 767', () => {
      setWindowWidth(767);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isDesktop).toBe(false);
    });
  });

  describe('responsive to window resize', () => {
    it('updates after resize from desktop to mobile (debounced)', () => {
      setWindowWidth(1280);
      const { result } = renderHook(() => useResponsive());
      expect(result.current.isMobile).toBe(false);

      act(() => {
        setWindowWidth(375);
        triggerResize();
        vi.advanceTimersByTime(200);
      });

      expect(result.current.isMobile).toBe(true);
    });

    it('debounces resize events (does not update before 150ms)', () => {
      setWindowWidth(1280);
      const { result } = renderHook(() => useResponsive());

      act(() => {
        setWindowWidth(375);
        triggerResize();
        vi.advanceTimersByTime(100); // Not enough
      });

      // windowSize should not have changed yet
      expect(result.current.windowSize.width).toBe(1280);
    });

    it('updates windowSize after 150ms debounce', () => {
      setWindowWidth(1280);
      const { result } = renderHook(() => useResponsive());

      act(() => {
        setWindowWidth(500);
        triggerResize();
        vi.advanceTimersByTime(151);
      });

      expect(result.current.windowSize.width).toBe(500);
    });
  });

  describe('breakpoints exposed', () => {
    it('exposes breakpoints object with md, lg, xl keys', () => {
      const { result } = renderHook(() => useResponsive());
      expect(result.current.breakpoints).toHaveProperty('md');
      expect(result.current.breakpoints).toHaveProperty('lg');
      expect(result.current.breakpoints).toHaveProperty('xl');
    });

    it('md breakpoint is 768', () => {
      const { result } = renderHook(() => useResponsive());
      expect(result.current.breakpoints.md).toBe(768);
    });
  });

  describe('cleanup', () => {
    it('removes resize event listener on unmount', () => {
      const removeSpy = vi.spyOn(window, 'removeEventListener');
      const { unmount } = renderHook(() => useResponsive());

      unmount();
      expect(removeSpy).toHaveBeenCalledWith('resize', expect.any(Function));
    });
  });
});
