/**
 * Tests for useStepUpVerification hook — pure React hook, no QueryClientProvider needed
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useStepUpVerification } from '@/hooks/useStepUpVerification';

describe('useStepUpVerification', () => {
  it('returns all expected properties', () => {
    const { result } = renderHook(() => useStepUpVerification());
    expect(result.current).toHaveProperty('isVerifying');
    expect(result.current).toHaveProperty('pendingAction');
    expect(result.current).toHaveProperty('requireVerification');
    expect(result.current).toHaveProperty('handleVerified');
    expect(result.current).toHaveProperty('handleCancel');
  });

  it('starts with isVerifying=false and no pendingAction', () => {
    const { result } = renderHook(() => useStepUpVerification());
    expect(result.current.isVerifying).toBe(false);
    expect(result.current.pendingAction).toBeNull();
  });

  it('requireVerification sets isVerifying=true and stores pendingAction', () => {
    const { result } = renderHook(() => useStepUpVerification());
    const callback = vi.fn();
    act(() => {
      result.current.requireVerification('delete_user', callback);
    });
    expect(result.current.isVerifying).toBe(true);
    expect(result.current.pendingAction).toEqual({ name: 'delete_user', callback });
  });

  it('handleVerified executes the pending callback', () => {
    const { result } = renderHook(() => useStepUpVerification());
    const callback = vi.fn();
    act(() => {
      result.current.requireVerification('delete_user', callback);
    });
    act(() => {
      result.current.handleVerified();
    });
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('handleVerified resets isVerifying and pendingAction', () => {
    const { result } = renderHook(() => useStepUpVerification());
    const callback = vi.fn();
    act(() => {
      result.current.requireVerification('action', callback);
    });
    act(() => {
      result.current.handleVerified();
    });
    expect(result.current.isVerifying).toBe(false);
    expect(result.current.pendingAction).toBeNull();
  });

  it('handleCancel resets isVerifying without calling callback', () => {
    const { result } = renderHook(() => useStepUpVerification());
    const callback = vi.fn();
    act(() => {
      result.current.requireVerification('action', callback);
    });
    act(() => {
      result.current.handleCancel();
    });
    expect(result.current.isVerifying).toBe(false);
    expect(result.current.pendingAction).toBeNull();
    expect(callback).not.toHaveBeenCalled();
  });

  it('handleVerified does nothing when no pending action exists', () => {
    const { result } = renderHook(() => useStepUpVerification());
    expect(() => {
      act(() => {
        result.current.handleVerified();
      });
    }).not.toThrow();
    expect(result.current.isVerifying).toBe(false);
  });

  it('requireVerification is callable multiple times (replaces pending action)', () => {
    const { result } = renderHook(() => useStepUpVerification());
    const cb1 = vi.fn();
    const cb2 = vi.fn();
    act(() => {
      result.current.requireVerification('action1', cb1);
    });
    act(() => {
      result.current.requireVerification('action2', cb2);
    });
    expect(result.current.pendingAction?.name).toBe('action2');
    act(() => {
      result.current.handleVerified();
    });
    expect(cb2).toHaveBeenCalled();
    expect(cb1).not.toHaveBeenCalled();
  });

  it('pendingAction.name matches the action name passed', () => {
    const { result } = renderHook(() => useStepUpVerification());
    act(() => {
      result.current.requireVerification('export_data', vi.fn());
    });
    expect(result.current.pendingAction?.name).toBe('export_data');
  });
});
