/**
 * Tests for useSoftDelete hook — pure React hook, no QueryClientProvider needed
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

describe('useSoftDelete', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Dynamic import after fake timers are set up
  async function getHook() {
    const { useSoftDelete } = await import('@/hooks/useSoftDelete');
    return useSoftDelete;
  }

  it('returns softDelete, UndoSnackbarProps, and handleUndo', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    expect(result.current).toHaveProperty('softDelete');
    expect(result.current).toHaveProperty('UndoSnackbarProps');
    expect(result.current).toHaveProperty('handleUndo');
  });

  it('snackbar starts closed', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    expect(result.current.UndoSnackbarProps.open).toBe(false);
  });

  it('opens snackbar when softDelete is called', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    const onDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'Item deleted', onDelete });
    });
    expect(result.current.UndoSnackbarProps.open).toBe(true);
    expect(result.current.UndoSnackbarProps.message).toBe('Item deleted');
  });

  it('executes onDelete after timeout', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    const onDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'Deleted', onDelete });
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDelete).toHaveBeenCalled();
  });

  it('does NOT execute onDelete when undo is called before timeout', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    const onDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'Deleted', onDelete });
    });
    act(() => {
      result.current.handleUndo();
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('closes snackbar after undo', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    act(() => {
      result.current.softDelete({ label: 'Deleted', onDelete: vi.fn() });
    });
    act(() => {
      result.current.handleUndo();
    });
    expect(result.current.UndoSnackbarProps.open).toBe(false);
  });

  it('respects custom timeout option', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete({ timeout: 2000 }));
    expect(result.current.UndoSnackbarProps.autoHideDuration).toBe(2000);
    const onDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'Deleted', onDelete });
    });
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(onDelete).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDelete).toHaveBeenCalled();
  });

  it('ignores clickaway close reason', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    const onDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'Deleted', onDelete });
    });
    act(() => {
      result.current.UndoSnackbarProps.onClose(null, 'clickaway');
    });
    // Snackbar stays open on clickaway
    expect(result.current.UndoSnackbarProps.open).toBe(true);
  });

  it('cancels previous pending delete when softDelete is called again', async () => {
    const useSoftDelete = await getHook();
    const { result } = renderHook(() => useSoftDelete());
    const firstDelete = vi.fn();
    const secondDelete = vi.fn();
    act(() => {
      result.current.softDelete({ label: 'First', onDelete: firstDelete });
    });
    act(() => {
      result.current.softDelete({ label: 'Second', onDelete: secondDelete });
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(firstDelete).not.toHaveBeenCalled();
    expect(secondDelete).toHaveBeenCalled();
    expect(result.current.UndoSnackbarProps.message).toBe('Second');
  });
});
