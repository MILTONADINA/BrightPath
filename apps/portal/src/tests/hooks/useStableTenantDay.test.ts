import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStableTenantDay } from '@/hooks/useStableTenantDay';

describe('useStableTenantDay', () => {
  afterEach(() => vi.useRealTimers());

  it('waits for the tenant zone, then pins one loader-and-saver day across midnight', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T20:59:00.000Z'));
    const state = { ready: false, timezone: undefined as string | undefined };
    const { result, rerender } = renderHook(() =>
      useStableTenantDay(state.timezone, null, state.ready),
    );
    expect(result.current).toBeUndefined();

    state.timezone = 'Africa/Nairobi';
    state.ready = true;
    rerender();
    expect(result.current).toBe('2026-08-21');

    act(() => vi.setSystemTime(new Date('2026-08-21T22:01:00.000Z')));
    rerender();
    expect(result.current).toBe('2026-08-21');

    state.timezone = 'Pacific/Kiritimati';
    rerender();
    expect(result.current).toBe('2026-08-21');
  });

  it('returns an explicit route day even while tenant configuration loads', () => {
    const { result } = renderHook(() =>
      useStableTenantDay(undefined, '2026-07-14', false),
    );
    expect(result.current).toBe('2026-07-14');
  });
});
