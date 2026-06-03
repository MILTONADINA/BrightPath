/**
 * Tests for useMobile hooks
 *
 * Tests useIsMobile, useIsPortrait, useIsTouchDevice
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { useIsMobile, useIsPortrait, useIsTouchDevice } from '@/hooks/useMobile';

describe('useMobile', () => {
  let listeners: Map<string, ((event: MediaQueryListEvent) => void)[]>;
  let matchesMap: Map<string, boolean>;

  function createMockMediaQuery() {
    listeners = new Map();
    matchesMap = new Map();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn((query: string) => {
        if (!listeners.has(query)) {
          listeners.set(query, []);
        }
        return {
          matches: matchesMap.get(query) ?? false,
          media: query,
          addEventListener: (_event: string, handler: (event: MediaQueryListEvent) => void) => {
            listeners.get(query)!.push(handler);
          },
          removeEventListener: (_event: string, handler: (event: MediaQueryListEvent) => void) => {
            const list = listeners.get(query) || [];
            const idx = list.indexOf(handler);
            if (idx >= 0) list.splice(idx, 1);
          },
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          dispatchEvent: vi.fn(),
        };
      }),
    });
  }

  function triggerMediaChange(query: string, matches: boolean) {
    matchesMap.set(query, matches);
    const handlers = listeners.get(query) || [];
    handlers.forEach((handler) =>
      handler({ matches } as MediaQueryListEvent)
    );
  }

  beforeEach(() => {
    createMockMediaQuery();
  });

  // ---------- useIsMobile ----------
  describe('useIsMobile', () => {
    it('returns false by default (desktop viewport)', () => {
      matchesMap.set('(max-width: 768px)', false);
      const { result } = renderHook(() => useIsMobile());
      expect(result.current).toBe(false);
    });

    it('returns true when viewport matches mobile', () => {
      matchesMap.set('(max-width: 768px)', true);
      const { result } = renderHook(() => useIsMobile());
      expect(result.current).toBe(true);
    });

    it('uses custom breakpoint', () => {
      matchesMap.set('(max-width: 1024px)', true);
      const { result } = renderHook(() => useIsMobile(1024));
      expect(result.current).toBe(true);
    });

    it('responds to media query changes', () => {
      matchesMap.set('(max-width: 768px)', false);
      const { result } = renderHook(() => useIsMobile());
      expect(result.current).toBe(false);

      act(() => {
        triggerMediaChange('(max-width: 768px)', true);
      });
      expect(result.current).toBe(true);

      act(() => {
        triggerMediaChange('(max-width: 768px)', false);
      });
      expect(result.current).toBe(false);
    });
  });

  // ---------- useIsPortrait ----------
  describe('useIsPortrait', () => {
    it('returns false for landscape', () => {
      matchesMap.set('(orientation: portrait)', false);
      const { result } = renderHook(() => useIsPortrait());
      expect(result.current).toBe(false);
    });

    it('returns true for portrait', () => {
      matchesMap.set('(orientation: portrait)', true);
      const { result } = renderHook(() => useIsPortrait());
      expect(result.current).toBe(true);
    });

    it('responds to orientation changes', () => {
      matchesMap.set('(orientation: portrait)', false);
      const { result } = renderHook(() => useIsPortrait());
      expect(result.current).toBe(false);

      act(() => {
        triggerMediaChange('(orientation: portrait)', true);
      });
      expect(result.current).toBe(true);
    });
  });

  // ---------- useIsTouchDevice ----------
  describe('useIsTouchDevice', () => {
    it('returns false when no touch support', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', {
        writable: true,
        value: 0,
      });
      // Ensure ontouchstart is not set
      const desc = Object.getOwnPropertyDescriptor(window, 'ontouchstart');
      if (desc) {
        delete (window as Record<string, unknown>).ontouchstart;
      }

      const { result } = renderHook(() => useIsTouchDevice());
      expect(result.current).toBe(false);
    });

    it('returns true when maxTouchPoints > 0', () => {
      Object.defineProperty(navigator, 'maxTouchPoints', {
        writable: true,
        value: 5,
      });

      const { result } = renderHook(() => useIsTouchDevice());
      expect(result.current).toBe(true);
    });
  });
});
