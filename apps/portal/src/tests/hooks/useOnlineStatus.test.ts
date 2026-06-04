import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// Define navigator.onLine as writable
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true,
});

// Background-sync registration mock. Note we deliberately do NOT define
// `self.registration` — that property does not exist in window scope, and the
// hook must not reference it (doing so throws a TypeError on reconnect).
const syncRegister = vi.fn().mockResolvedValue(undefined);

Object.defineProperty(navigator, 'serviceWorker', {
  writable: true,
  configurable: true,
  value: {
    ready: Promise.resolve({
      sync: { register: syncRegister },
    }),
  },
});

import { useOnlineStatus } from '@/hooks/useOnlineStatus';

describe('useOnlineStatus', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'onLine', { writable: true, value: true });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns a boolean', () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(typeof result.current).toBe('boolean');
  });

  it('returns true when navigator.onLine is true', () => {
    Object.defineProperty(navigator, 'onLine', { writable: true, value: true });
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);
  });

  it('returns false when navigator.onLine is false', () => {
    Object.defineProperty(navigator, 'onLine', { writable: true, value: false });
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(false);
  });

  it('updates to false on offline event', () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current).toBe(false);
  });

  it('updates to true on online event', () => {
    Object.defineProperty(navigator, 'onLine', { writable: true, value: false });
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(false);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(result.current).toBe(true);
  });

  it('registers background sync on reconnect without referencing self.registration', async () => {
    // self.registration is intentionally undefined (window scope); the hook
    // must not throw when the online event fires.
    Object.defineProperty(navigator, 'onLine', { writable: true, value: false });
    renderHook(() => useOnlineStatus());

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      // allow navigator.serviceWorker.ready microtask to resolve
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(syncRegister).toHaveBeenCalledWith('sync-pending-operations');
  });

  it('does not throw on reconnect when the registration lacks sync support', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      writable: true,
      configurable: true,
      value: {
        // registration without a `sync` member (e.g. Safari)
        ready: Promise.resolve({}),
      },
    });
    Object.defineProperty(navigator, 'onLine', { writable: true, value: false });
    const { result } = renderHook(() => useOnlineStatus());

    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current).toBe(true);
    expect(syncRegister).not.toHaveBeenCalled();

    // restore the sync-capable mock for subsequent tests
    Object.defineProperty(navigator, 'serviceWorker', {
      writable: true,
      configurable: true,
      value: { ready: Promise.resolve({ sync: { register: syncRegister } }) },
    });
  });

  it('cleans up event listeners on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useOnlineStatus());
    unmount();
    expect(removeEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('offline', expect.any(Function));
    removeEventListenerSpy.mockRestore();
  });
});
