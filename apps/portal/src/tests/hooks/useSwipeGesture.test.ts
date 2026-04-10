import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useSwipeGesture, useSwipeToDelete } from '@/hooks/useSwipeGesture';

describe('useSwipeGesture', () => {
  it('returns onTouchStart and onTouchEnd handlers', () => {
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeLeft: vi.fn(), onSwipeRight: vi.fn() })
    );
    expect(typeof result.current.onTouchStart).toBe('function');
    expect(typeof result.current.onTouchEnd).toBe('function');
  });

  it('works without any callbacks', () => {
    const { result } = renderHook(() => useSwipeGesture({}));
    expect(result.current).toHaveProperty('onTouchStart');
    expect(result.current).toHaveProperty('onTouchEnd');
  });

  it('calls onSwipeRight when swiping right with sufficient distance and velocity', () => {
    const onSwipeRight = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeRight, threshold: 50, velocityThreshold: 0.3 })
    );

    const mockTouchStart = {
      touches: [{ clientX: 0, clientY: 0 }],
    } as unknown as React.TouchEvent;

    result.current.onTouchStart(mockTouchStart);

    // Simulate fast rightward swipe: 100px in 100ms = 1 px/ms velocity
    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 100);
    const mockTouchEnd = {
      changedTouches: [{ clientX: 100, clientY: 0 }],
    } as unknown as React.TouchEvent;

    result.current.onTouchEnd(mockTouchEnd);
    expect(onSwipeRight).toHaveBeenCalled();
  });

  it('calls onSwipeLeft when swiping left with sufficient distance and velocity', () => {
    const onSwipeLeft = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeLeft, threshold: 50, velocityThreshold: 0.3 })
    );

    const startX = 200;
    const mockTouchStart = {
      touches: [{ clientX: startX, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchStart(mockTouchStart);

    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 100);
    const mockTouchEnd = {
      changedTouches: [{ clientX: startX - 100, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchEnd(mockTouchEnd);

    expect(onSwipeLeft).toHaveBeenCalled();
  });

  it('does not trigger swipe when distance is below threshold', () => {
    const onSwipeRight = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeRight, threshold: 100 })
    );

    const mockTouchStart = {
      touches: [{ clientX: 0, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchStart(mockTouchStart);

    const mockTouchEnd = {
      changedTouches: [{ clientX: 30, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchEnd(mockTouchEnd);

    expect(onSwipeRight).not.toHaveBeenCalled();
  });

  it('does nothing on onTouchEnd when no prior touchStart', () => {
    const onSwipeLeft = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeLeft })
    );

    const mockTouchEnd = {
      changedTouches: [{ clientX: 0, clientY: 0 }],
    } as unknown as React.TouchEvent;

    expect(() => result.current.onTouchEnd(mockTouchEnd)).not.toThrow();
    expect(onSwipeLeft).not.toHaveBeenCalled();
  });

  it('calls onSwipeDown for vertical downward swipe', () => {
    const onSwipeDown = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeDown, threshold: 50, velocityThreshold: 0.3 })
    );

    const mockTouchStart = {
      touches: [{ clientX: 0, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchStart(mockTouchStart);

    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 100);
    const mockTouchEnd = {
      changedTouches: [{ clientX: 0, clientY: 100 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchEnd(mockTouchEnd);

    expect(onSwipeDown).toHaveBeenCalled();
  });

  it('calls onSwipeUp for vertical upward swipe', () => {
    const onSwipeUp = vi.fn();
    const { result } = renderHook(() =>
      useSwipeGesture({ onSwipeUp, threshold: 50, velocityThreshold: 0.3 })
    );

    const mockTouchStart = {
      touches: [{ clientX: 0, clientY: 200 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchStart(mockTouchStart);

    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 100);
    const mockTouchEnd = {
      changedTouches: [{ clientX: 0, clientY: 100 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchEnd(mockTouchEnd);

    expect(onSwipeUp).toHaveBeenCalled();
  });
});

describe('useSwipeToDelete', () => {
  it('returns touch handlers', () => {
    const onDelete = vi.fn();
    const { result } = renderHook(() => useSwipeToDelete(onDelete));
    expect(typeof result.current.onTouchStart).toBe('function');
    expect(typeof result.current.onTouchEnd).toBe('function');
  });

  it('triggers delete on left swipe beyond 100px threshold', () => {
    const onDelete = vi.fn();
    const { result } = renderHook(() => useSwipeToDelete(onDelete));

    const mockTouchStart = {
      touches: [{ clientX: 300, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchStart(mockTouchStart);

    vi.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 100);
    const mockTouchEnd = {
      changedTouches: [{ clientX: 100, clientY: 0 }],
    } as unknown as React.TouchEvent;
    result.current.onTouchEnd(mockTouchEnd);

    expect(onDelete).toHaveBeenCalled();
  });
});
