import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { usePolling, useManualPolling } from '@/hooks/usePolling';

// ─── usePolling (auto-polls on mount) ───────────────────────────────────────
// The async while-loop runs inside a useEffect and is hard to drive
// synchronously. We verify the public contract: shape, disabled guard,
// and initial state. Behavioral async outcomes are covered via useManualPolling
// which exposes the same polling logic through a callable trigger.

describe('usePolling', () => {
  it('returns correct shape', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: false })
    );
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isPolling');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('retryCount');
  });

  it('does not start polling when enabled=false', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: false })
    );
    expect(queryFn).not.toHaveBeenCalled();
    expect(result.current.isPolling).toBe(false);
  });

  it('starts polling (isPolling=true) immediately when enabled=true', async () => {
    const queryFn = vi.fn().mockReturnValue(new Promise(() => {})); // never resolves
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: true, maxRetries: 5, retryDelay: 10000 })
    );
    // After mount, effect fires and sets isPolling=true
    await act(async () => { await Promise.resolve(); });
    expect(result.current.isPolling).toBe(true);
  });

  it('initial data is null', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: false })
    );
    expect(result.current.data).toBeNull();
  });

  it('initial error is null', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: false })
    );
    expect(result.current.error).toBeNull();
  });

  it('initial retryCount is 0', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      usePolling(queryFn, () => false, { enabled: false })
    );
    expect(result.current.retryCount).toBe(0);
  });
});

// ─── useManualPolling (trigger-based, full async coverage) ───────────────────

describe('useManualPolling', () => {
  it('returns correct shape with startPolling function', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      useManualPolling(queryFn, () => false)
    );
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isPolling');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('retryCount');
    expect(result.current).toHaveProperty('startPolling');
    expect(typeof result.current.startPolling).toBe('function');
  });

  it('does not auto-poll on mount', () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    renderHook(() => useManualPolling(queryFn, () => false));
    expect(queryFn).not.toHaveBeenCalled();
  });

  it('startPolling returns success=true when condition met immediately', async () => {
    const queryFn = vi
      .fn()
      .mockResolvedValue({ data: { ready: true }, error: null });
    const { result } = renderHook(() =>
      useManualPolling<{ ready: boolean }>(queryFn, (d) => !!d?.ready, { maxRetries: 5, retryDelay: 0 })
    );
    let outcome: { success: boolean; data: unknown } | undefined;
    await act(async () => {
      outcome = await result.current.startPolling();
    });
    expect(outcome?.success).toBe(true);
    expect(outcome?.data).toEqual({ ready: true });
  });

  it('startPolling sets data to the resolved value', async () => {
    const queryFn = vi.fn().mockResolvedValue({ data: { id: 'x1' }, error: null });
    const { result } = renderHook(() =>
      useManualPolling<{ id: string }>(queryFn, (d) => !!d?.id, { maxRetries: 5, retryDelay: 0 })
    );
    await act(async () => { await result.current.startPolling(); });
    expect(result.current.data).toEqual({ id: 'x1' });
  });

  it('startPolling returns success=false on timeout', async () => {
    const queryFn = vi.fn().mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() =>
      useManualPolling(queryFn, () => false, { maxRetries: 2, retryDelay: 0 })
    );
    let outcome: { success: boolean; data: unknown } | undefined;
    await act(async () => {
      outcome = await result.current.startPolling();
    });
    expect(outcome?.success).toBe(false);
    expect(result.current.error?.message).toMatch(/Polling timeout/);
  });

  it('startPolling returns success=false when queryFn throws', async () => {
    const queryFn = vi.fn().mockRejectedValue(new Error('network fail'));
    const { result } = renderHook(() =>
      useManualPolling(queryFn, () => false, { maxRetries: 3, retryDelay: 0 })
    );
    let outcome: { success: boolean; data: unknown } | undefined;
    await act(async () => {
      outcome = await result.current.startPolling();
    });
    expect(outcome?.success).toBe(false);
    expect(result.current.error?.message).toBe('network fail');
  });

  it('startPolling returns success=false when queryFn returns error field', async () => {
    const queryFn = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'server error' },
    });
    const { result } = renderHook(() =>
      useManualPolling(queryFn, () => false, { maxRetries: 3, retryDelay: 0 })
    );
    let outcome: { success: boolean; data: unknown } | undefined;
    await act(async () => {
      outcome = await result.current.startPolling();
    });
    expect(outcome?.success).toBe(false);
    expect(result.current.error?.message).toBe('server error');
  });

  it('isPolling becomes false after startPolling completes', async () => {
    const queryFn = vi.fn().mockResolvedValue({ data: { done: true }, error: null });
    const { result } = renderHook(() =>
      useManualPolling<{ done: boolean }>(queryFn, (d) => !!d?.done, { maxRetries: 5, retryDelay: 0 })
    );
    await act(async () => { await result.current.startPolling(); });
    expect(result.current.isPolling).toBe(false);
  });
});
