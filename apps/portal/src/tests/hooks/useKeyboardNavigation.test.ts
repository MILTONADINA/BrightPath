import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useKeyboardNavigation } from '@/hooks/useKeyboardNavigation';

describe('useKeyboardNavigation', () => {
  it('returns the shortcuts array passed in', () => {
    const shortcuts = [
      { key: 's', ctrl: true, handler: vi.fn(), description: 'Save' },
    ];
    const { result } = renderHook(() => useKeyboardNavigation(shortcuts));
    expect(result.current).toBe(shortcuts);
  });

  it('registers a keydown listener on mount', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const shortcuts = [
      { key: 'k', handler: vi.fn(), description: 'Search' },
    ];
    renderHook(() => useKeyboardNavigation(shortcuts));
    expect(addSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    addSpy.mockRestore();
  });

  it('removes keydown listener on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const shortcuts = [
      { key: 'k', handler: vi.fn(), description: 'Search' },
    ];
    const { unmount } = renderHook(() => useKeyboardNavigation(shortcuts));
    unmount();
    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    removeSpy.mockRestore();
  });

  it('calls handler when matching key event is fired', () => {
    const handler = vi.fn();
    const shortcuts = [
      { key: 'Enter', handler, description: 'Confirm' },
    ];
    renderHook(() => useKeyboardNavigation(shortcuts));

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    window.dispatchEvent(event);

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not call handler for non-matching key', () => {
    const handler = vi.fn();
    const shortcuts = [
      { key: 'Escape', handler, description: 'Close' },
    ];
    renderHook(() => useKeyboardNavigation(shortcuts));

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    window.dispatchEvent(event);

    expect(handler).not.toHaveBeenCalled();
  });

  it('handles empty shortcuts array without error', () => {
    expect(() => renderHook(() => useKeyboardNavigation([]))).not.toThrow();
  });
});
