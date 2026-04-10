/**
 * Tests for usePWAInstall hook
 *
 * This hook is intentionally disabled — the portal is not a PWA install target
 * because BrightPath ships native Flutter apps. All values must be inert.
 */
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { usePWAInstall } from '@/hooks/usePWAInstall';

describe('usePWAInstall', () => {
  it('returns isInstalled as false', () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.isInstalled).toBe(false);
  });

  it('returns isInstallable as false', () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.isInstallable).toBe(false);
  });

  it('returns canInstall as false', () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.canInstall).toBe(false);
  });

  it('returns installError as null', () => {
    const { result } = renderHook(() => usePWAInstall());
    expect(result.current.installError).toBeNull();
  });

  it('exposes promptInstall as an async no-op function', async () => {
    const { result } = renderHook(() => usePWAInstall());

    await act(async () => {
      const returnValue = await result.current.promptInstall();
      expect(returnValue).toBeUndefined();
    });
  });

  it('promptInstall does not throw', async () => {
    const { result } = renderHook(() => usePWAInstall());

    await expect(
      act(async () => {
        await result.current.promptInstall();
      })
    ).resolves.not.toThrow();
  });

  it('returns a stable shape every render', () => {
    const { result, rerender } = renderHook(() => usePWAInstall());

    const first = result.current;
    rerender();
    const second = result.current;

    expect(second.isInstalled).toBe(first.isInstalled);
    expect(second.isInstallable).toBe(first.isInstallable);
    expect(second.canInstall).toBe(first.canInstall);
    expect(second.installError).toBe(first.installError);
  });
});
