import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/secure-storage', () => ({
  secureStorage: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}));

import { useLocalStorage, useSessionStorage } from '@/hooks/useLocalStorage';

describe('useLocalStorage', () => {
  it('returns initial value while loading', () => {
    const { result } = renderHook(() => useLocalStorage('test-key', 'default'));
    const [value, , isLoading] = result.current;
    expect(value).toBe('default');
    expect(isLoading).toBe(true);
  });

  it('returns storedValue, setValue and isLoading tuple', () => {
    const { result } = renderHook(() => useLocalStorage('key', 42));
    expect(result.current).toHaveLength(3);
    const [value, setValue, isLoading] = result.current;
    expect(typeof value).toBe('number');
    expect(typeof setValue).toBe('function');
    expect(typeof isLoading).toBe('boolean');
  });

  it('setValue can be called with a new value', async () => {
    const { result } = renderHook(() => useLocalStorage('my-key', 'initial'));
    const [, setValue] = result.current;
    await act(async () => {
      await setValue('updated');
    });
    const [newValue] = result.current;
    expect(newValue).toBe('updated');
  });

  it('setValue accepts a function updater', async () => {
    const { result } = renderHook(() => useLocalStorage('count', 0));
    const [, setValue] = result.current;
    await act(async () => {
      await setValue((prev) => prev + 1);
    });
    const [newValue] = result.current;
    expect(newValue).toBe(1);
  });

  it('works with object values', () => {
    const initial = { name: 'test', active: true };
    const { result } = renderHook(() => useLocalStorage('obj-key', initial));
    const [value] = result.current;
    expect(value).toEqual(initial);
  });
});

describe('useSessionStorage', () => {
  it('returns initial value and setter', () => {
    const { result } = renderHook(() => useSessionStorage('session-key', 'hello'));
    const [value, setValue, isLoading] = result.current;
    expect(value).toBe('hello');
    expect(typeof setValue).toBe('function');
    expect(isLoading).toBe(true);
  });

  it('setValue updates the stored value', async () => {
    const { result } = renderHook(() => useSessionStorage('session-num', 0));
    const [, setValue] = result.current;
    await act(async () => {
      await setValue(99);
    });
    const [newValue] = result.current;
    expect(newValue).toBe(99);
  });
});
