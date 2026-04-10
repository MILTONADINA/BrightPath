import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/theme/muiTheme', () => ({
  lightTheme: { palette: { mode: 'light' } },
  darkTheme: { palette: { mode: 'dark' } },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Mock matchMedia
beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  localStorage.clear();
});

import { useColorMode } from '@/hooks/useColorMode';

describe('useColorMode', () => {
  it('returns expected properties', () => {
    const { result } = renderHook(() => useColorMode());
    expect(result.current).toHaveProperty('mode');
    expect(result.current).toHaveProperty('resolvedMode');
    expect(result.current).toHaveProperty('setMode');
    expect(result.current).toHaveProperty('toggleColorMode');
    expect(result.current).toHaveProperty('isDark');
    expect(result.current).toHaveProperty('theme');
  });

  it('defaults to system mode when localStorage is empty', () => {
    const { result } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe('system');
  });

  it('resolvedMode is light or dark', () => {
    const { result } = renderHook(() => useColorMode());
    expect(['light', 'dark']).toContain(result.current.resolvedMode);
  });

  it('isDark is a boolean', () => {
    const { result } = renderHook(() => useColorMode());
    expect(typeof result.current.isDark).toBe('boolean');
  });

  it('setMode changes mode to dark', () => {
    const { result } = renderHook(() => useColorMode());
    act(() => {
      result.current.setMode('dark');
    });
    expect(result.current.mode).toBe('dark');
    expect(result.current.isDark).toBe(true);
  });

  it('setMode changes mode to light', () => {
    const { result } = renderHook(() => useColorMode());
    act(() => {
      result.current.setMode('light');
    });
    expect(result.current.mode).toBe('light');
    expect(result.current.isDark).toBe(false);
  });

  it('toggleColorMode switches from light to dark', () => {
    const { result } = renderHook(() => useColorMode());
    act(() => { result.current.setMode('light'); });
    act(() => { result.current.toggleColorMode(); });
    expect(result.current.mode).toBe('dark');
  });

  it('toggleColorMode switches from dark to light', () => {
    const { result } = renderHook(() => useColorMode());
    act(() => { result.current.setMode('dark'); });
    act(() => { result.current.toggleColorMode(); });
    expect(result.current.mode).toBe('light');
  });

  it('theme is an object', () => {
    const { result } = renderHook(() => useColorMode());
    expect(typeof result.current.theme).toBe('object');
  });

  it('persists mode to localStorage', () => {
    const { result } = renderHook(() => useColorMode());
    act(() => { result.current.setMode('dark'); });
    expect(localStorage.getItem('brightpath-color-mode')).toBe('dark');
  });
});
