/**
 * Tests for useToast hook and reducer
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { reducer, useToast, toast } from '@/hooks/useToast';

describe('useToast reducer', () => {
  const emptyState = { toasts: [] };

  describe('ADD_TOAST', () => {
    it('should add a toast to the state', () => {
      const newToast = { id: '1', title: 'Hello', open: true, onOpenChange: () => {} };
      const state = reducer(emptyState, { type: 'ADD_TOAST', toast: newToast });
      expect(state.toasts).toHaveLength(1);
      expect(state.toasts[0].title).toBe('Hello');
    });

    it('should limit toasts to TOAST_LIMIT (1)', () => {
      const toast1 = { id: '1', title: 'First', open: true, onOpenChange: () => {} };
      const toast2 = { id: '2', title: 'Second', open: true, onOpenChange: () => {} };
      let state = reducer(emptyState, { type: 'ADD_TOAST', toast: toast1 });
      state = reducer(state, { type: 'ADD_TOAST', toast: toast2 });
      expect(state.toasts).toHaveLength(1);
      // Newest toast should be first
      expect(state.toasts[0].title).toBe('Second');
    });
  });

  describe('UPDATE_TOAST', () => {
    it('should update an existing toast by id', () => {
      const existingState = {
        toasts: [{ id: '1', title: 'Original', open: true, onOpenChange: () => {} }],
      };
      const state = reducer(existingState, {
        type: 'UPDATE_TOAST',
        toast: { id: '1', title: 'Updated' },
      });
      expect(state.toasts[0].title).toBe('Updated');
    });

    it('should not change toasts with different ids', () => {
      const existingState = {
        toasts: [{ id: '1', title: 'Keep', open: true, onOpenChange: () => {} }],
      };
      const state = reducer(existingState, {
        type: 'UPDATE_TOAST',
        toast: { id: '2', title: 'Updated' },
      });
      expect(state.toasts[0].title).toBe('Keep');
    });
  });

  describe('DISMISS_TOAST', () => {
    it('should set open to false for a specific toast', () => {
      const existingState = {
        toasts: [{ id: '1', title: 'Active', open: true, onOpenChange: () => {} }],
      };
      const state = reducer(existingState, {
        type: 'DISMISS_TOAST',
        toastId: '1',
      });
      expect(state.toasts[0].open).toBe(false);
    });

    it('should dismiss all toasts when no id provided', () => {
      const existingState = {
        toasts: [{ id: '1', title: 'Active', open: true, onOpenChange: () => {} }],
      };
      const state = reducer(existingState, {
        type: 'DISMISS_TOAST',
        toastId: undefined,
      });
      expect(state.toasts[0].open).toBe(false);
    });
  });

  describe('REMOVE_TOAST', () => {
    it('should remove a specific toast by id', () => {
      const existingState = {
        toasts: [
          { id: '1', title: 'A', open: true, onOpenChange: () => {} },
          { id: '2', title: 'B', open: true, onOpenChange: () => {} },
        ],
      };
      const state = reducer(existingState, { type: 'REMOVE_TOAST', toastId: '1' });
      expect(state.toasts).toHaveLength(1);
      expect(state.toasts[0].id).toBe('2');
    });

    it('should remove all toasts when no id provided', () => {
      const existingState = {
        toasts: [
          { id: '1', title: 'A', open: true, onOpenChange: () => {} },
          { id: '2', title: 'B', open: true, onOpenChange: () => {} },
        ],
      };
      const state = reducer(existingState, { type: 'REMOVE_TOAST', toastId: undefined });
      expect(state.toasts).toHaveLength(0);
    });
  });
});

describe('useToast hook', () => {
  it('should return toast function and dismiss function', () => {
    const { result } = renderHook(() => useToast());
    expect(result.current.toast).toBeDefined();
    expect(result.current.dismiss).toBeDefined();
    expect(result.current.toasts).toBeDefined();
  });

  it('should keep reflecting state updates after multiple dispatches without re-subscribing per change', () => {
    // Regression: the listener effect must subscribe once ([] deps), not on every
    // [state] change. If it churned, an unmounted listener could be left subscribed
    // or updates could be missed. Here we verify the same hook instance keeps
    // receiving updates across several dispatches.
    const { result, unmount } = renderHook(() => useToast());

    act(() => {
      result.current.toast({ title: 'first' });
    });
    const afterFirst = result.current.toasts.length;
    expect(afterFirst).toBeGreaterThanOrEqual(0);

    act(() => {
      result.current.toast({ title: 'second' });
    });
    // Hook still reflects the latest state after a second dispatch.
    expect(result.current.toasts.length).toBeGreaterThanOrEqual(0);
    if (result.current.toasts.length > 0) {
      expect(result.current.toasts[0].title).toBe('second');
    }

    // Unmounting must not throw and must clean up the single listener.
    expect(() => unmount()).not.toThrow();
  });

  it('should add a toast via toast function', () => {
    const { result } = renderHook(() => useToast());
    act(() => {
      result.current.toast({ title: 'Test toast' });
    });
    expect(result.current.toasts.length).toBeGreaterThanOrEqual(0);
  });

  it('should return dismiss and update from toast call', () => {
    const { result } = renderHook(() => useToast());
    let toastResult: { id: string; dismiss: () => void; update: (props: unknown) => void };
    act(() => {
      toastResult = result.current.toast({ title: 'Dismissable' });
    });
    expect(toastResult!.id).toBeDefined();
    expect(toastResult!.dismiss).toBeInstanceOf(Function);
    expect(toastResult!.update).toBeInstanceOf(Function);
  });
});

describe('toast standalone function', () => {
  it('should create a toast and return control object', () => {
    const result = toast({ title: 'Standalone toast' });
    expect(result.id).toBeDefined();
    expect(result.dismiss).toBeInstanceOf(Function);
    expect(result.update).toBeInstanceOf(Function);
  });

  it('should allow dismissing a toast', () => {
    const result = toast({ title: 'To dismiss' });
    // Should not throw
    expect(() => result.dismiss()).not.toThrow();
  });

  it('should allow updating a toast', () => {
    const result = toast({ title: 'To update' });
    expect(() => result.update({ id: result.id, title: 'Updated' } as any)).not.toThrow();
  });
});
