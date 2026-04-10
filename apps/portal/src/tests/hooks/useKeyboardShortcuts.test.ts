import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

describe('useKeyboardShortcuts', () => {
  it('mounts without error with empty shortcuts', () => {
    expect(() => renderHook(() => useKeyboardShortcuts([]))).not.toThrow();
  });

  it('registers keydown listener on mount', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    renderHook(() =>
      useKeyboardShortcuts([
        { key: 's', ctrlOrCmd: true, callback: vi.fn(), description: 'Save' },
      ])
    );
    expect(addSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    addSpy.mockRestore();
  });

  it('removes keydown listener on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() =>
      useKeyboardShortcuts([
        { key: 'k', ctrlOrCmd: true, callback: vi.fn(), description: 'Search' },
      ])
    );
    unmount();
    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
    removeSpy.mockRestore();
  });

  it('calls callback when matching Ctrl+key is pressed', () => {
    const callback = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts([
        { key: 's', ctrlOrCmd: true, callback, description: 'Save' },
      ])
    );

    const event = new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      bubbles: true,
    });
    window.dispatchEvent(event);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('does not call callback when shortcut does not match', () => {
    const callback = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts([
        { key: 'x', ctrlOrCmd: true, callback, description: 'Delete' },
      ])
    );

    // Ctrl+S — should not match Ctrl+X
    const event = new KeyboardEvent('keydown', {
      key: 's',
      ctrlKey: true,
      bubbles: true,
    });
    window.dispatchEvent(event);

    expect(callback).not.toHaveBeenCalled();
  });

  it('handles multiple shortcuts', () => {
    const save = vi.fn();
    const search = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts([
        { key: 's', ctrlOrCmd: true, callback: save, description: 'Save' },
        { key: 'k', ctrlOrCmd: true, callback: search, description: 'Search' },
      ])
    );

    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })
    );

    expect(save).not.toHaveBeenCalled();
    expect(search).toHaveBeenCalledTimes(1);
  });
});
