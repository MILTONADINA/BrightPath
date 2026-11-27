/**
 * US-41.5: surfaces show only admitted workflows and no inventory creates
 * authority. A principal navigating with a generic admin role, a deep link or
 * a cached projection sees no unadmitted entry; a context switch purges the
 * old projection before rendering; a stale projection fails closed; signal
 * `unadmitted UI capability exposure` stays at zero.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { backendApi } from '@/lib/backend-api';
import {
  __resetProjectionStoreForTests,
  PROJECTION_MAX_AGE_MS,
  readProjection,
  ensureProjection,
} from './capabilityProjectionStore';
import { CapabilityProjectionProvider, useCapabilityProjection, useIsOperationAdmitted } from './useCapabilityProjection';
import { filterNavigation, unadmittedNavigationExposures } from './filterNavigation';

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: null }) }));

const page = (ids: string[]) => ({
  release_state: 'ADMITTED',
  reason_code: 'admitted',
  surface: 'portal',
  items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
  meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
});

function wrapperFor(key: { current: string | null }) {
  return ({ children }: { children: ReactNode }) => (
    <CapabilityProjectionProvider contextKey={key.current}>{children}</CapabilityProjectionProvider>
  );
}

describe('US-41.5 navigation projection', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
  });

  it('fails closed with no context (signed out): nothing admitted, no request', () => {
    const key = { current: null as string | null };
    const { result } = renderHook(() => useCapabilityProjection(), { wrapper: wrapperFor(key) });
    expect(result.current.status).toBe('unavailable');
    expect(backendApi.get).not.toHaveBeenCalled();
  });

  it('shares one request between consumers of the same context', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: page(['attendance.mark']) } as never);
    const key = { current: 'u1:t1:s1' };
    const wrapper = wrapperFor(key);
    const a = renderHook(() => useIsOperationAdmitted('attendance.mark'), { wrapper });
    const b = renderHook(() => useIsOperationAdmitted('attendance.mark'), { wrapper });
    await waitFor(() => expect(a.result.current).toBe(true));
    expect(b.result.current).toBe(true);
    expect(backendApi.get).toHaveBeenCalledTimes(1);
  });

  it('a context switch purges the old projection before anything renders for the new one', async () => {
    let resolveSecond: (v: { data: unknown }) => void = () => {};
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({ data: page(['reports.generate']) } as never)
      .mockImplementationOnce(() => new Promise((r) => { resolveSecond = r; }));
    const key = { current: 'u1:t1:school-a' };
    const { result, rerender } = renderHook(() => useCapabilityProjection(), { wrapper: wrapperFor(key) });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    key.current = 'u1:t1:school-b';
    rerender();
    expect(result.current.status).toBe('loading');
    expect(filterNavigation([{ href: '/reports', operationId: 'reports.generate' }], result.current).items).toEqual([]);

    await act(async () => resolveSecond({ data: page([]) }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    if (result.current.status === 'ready') expect(result.current.admitted.has('reports.generate')).toBe(false);
  });

  it('a stale projection fails closed and admits nothing', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: page(['reports.generate']) } as never);
    const t0 = 1_000_000;
    ensureProjection('k', async () => ({ status: 'ready', admitted: new Set(['reports.generate']), fetchedAtMs: t0 }), t0);
    await waitFor(() => expect(readProjection('k', t0).status).toBe('ready'));
    const stale = readProjection('k', t0 + PROJECTION_MAX_AGE_MS + 1);
    expect(stale.status === 'unavailable' && stale.failure).toBe('stale');
    expect(filterNavigation([{ href: '/reports', operationId: 'reports.generate' }], stale).items).toEqual([]);
  });

  it('a generic admin role, a route row or a deep-link entry never adds an item; exposure signal is zero', () => {
    const projection = { status: 'ready' as const, admitted: new Set(['attendance.mark']), fetchedAtMs: 5 };
    const candidates = [
      { href: '/attendance', operationId: 'attendance.mark', role: 'teacher' },
      { href: '/hr/staff', role: 'super_admin', routeClassification: 'portal' },
      { href: '/lms/courses/42', role: 'school_admin', deepLink: true },
    ];
    const rendered = filterNavigation(candidates, projection, { nowMs: 10 }).items;
    expect(rendered.map((i) => i.href)).toEqual(['/attendance']);
    expect(unadmittedNavigationExposures(rendered, projection, { nowMs: 10 })).toHaveLength(0);
  });
});
