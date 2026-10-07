/**
 * INV-AUTHZ-034 — the portal's release admission is inert unless the build
 * enables it, fails closed in every state that is not "discovery produced an
 * operation list", and distinguishes "nothing is available" from "we could not
 * check".
 */
import { act, renderHook, waitFor, configure } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const authState = vi.hoisted(() => ({ user: { id: 'user-1' } as { id: string } | null }));
const fetchReleaseDiscovery = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: authState.user }) }));
vi.mock('@/lib/api/release-discovery', () => ({ fetchReleaseDiscovery }));

import {
  INACTIVE_RELEASE_ADMISSION,
  buildReleaseAdmission,
  routeRelease,
  useLiveReleaseAdmission,
  useReleaseAdmission,
  type ReleaseAdmissionStatus,
} from '@/hooks/useReleaseAdmission';
import { dispatchReleaseRefusal } from '@/lib/release/release-refusal';
import type { ReleaseModule } from '@/lib/release/release-modules';
import type { ReleaseDiscoveryResult } from '@/lib/api/release-discovery';

const SUBJECTS = 'http.SubjectsController.findAll';
const CLASSES = 'http.ClassesController.findAll';
const LEVELS = 'http.AcademicGradeLevelsController.findAllGradeLevels';
const YEARS = 'http.AcademicController.findAllYears';

const FIXTURE: readonly ReleaseModule[] = [
  { id: 'reports', routes: ['/reports'], operations: ['http.R.list'] },
];
const selected = (...ops: string[]): ReleaseDiscoveryResult => ({
  kind: 'PROFILE_SELECTED',
  operations: new Set(ops),
  manifestDigest: 'sha256:aaa',
  generation: 1,
});

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { Wrapper, client };
}

beforeEach(() => {
  authState.user = { id: 'user-1' };
  fetchReleaseDiscovery.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('buildReleaseAdmission', () => {
  it('admits a declared module only when ready and every operation is enabled', () => {
    const ready = buildReleaseAdmission({
      status: 'ready',
      result: selected('http.R.list'),
      modules: FIXTURE,
      shellRoutes: ['/help'],
    });
    expect(ready.admits('/reports')).toBe(true);
    expect(ready.admits('/reports/term-1')).toBe(true);
    expect(ready.admits('/finance/invoices')).toBe(false);
    expect(ready.admitsOperation('http.R.list')).toBe(true);
    expect(ready.admitsOperation('http.Other.op')).toBe(false);

    const missing = buildReleaseAdmission({
      status: 'ready',
      result: selected('http.Other.op'),
      modules: FIXTURE,
      shellRoutes: ['/help'],
    });
    expect(missing.admits('/reports')).toBe(false);
  });

  it.each<ReleaseAdmissionStatus>(['idle', 'loading', 'nothing', 'error'])(
    'admits no module in the %s state, even if an operation list is passed in',
    (status) => {
      const admission = buildReleaseAdmission({
        status: status as Exclude<ReleaseAdmissionStatus, 'inactive'>,
        result: selected('http.R.list'),
        modules: FIXTURE,
        shellRoutes: ['/help'],
      });
      expect(admission.admits('/reports')).toBe(false);
      expect(admission.admitsOperation('http.R.list')).toBe(false);
      expect(admission.admits('/help')).toBe(true);
      expect(admission.admits('/help/topic')).toBe(true);
    },
  );

  it('reports why nothing is available', () => {
    expect(buildReleaseAdmission({ status: 'nothing', result: { kind: 'UNAVAILABLE' } }).reason).toBe(
      'RELEASE_AUTHORITY_UNAVAILABLE',
    );
    expect(
      buildReleaseAdmission({ status: 'nothing', result: { kind: 'NO_PROFILE_SELECTED' } }).reason,
    ).toBe('NO_PROFILE_SELECTED');
    expect(buildReleaseAdmission({ status: 'ready', result: selected() }).reason).toBeUndefined();
  });
});

describe('routeRelease', () => {
  const ready = buildReleaseAdmission({
    status: 'ready',
    result: selected('http.R.list'),
    modules: FIXTURE,
    shellRoutes: ['/help'],
  });
  const withStatus = (status: Exclude<ReleaseAdmissionStatus, 'inactive'>, refetch = vi.fn()) =>
    buildReleaseAdmission({ status, modules: FIXTURE, shellRoutes: ['/help'], refetch });

  it('is inactive, and blocks nothing, when the build does not enable the release', () => {
    expect(routeRelease(INACTIVE_RELEASE_ADMISSION, '/anything')).toEqual({ kind: 'inactive' });
  });

  it('allows an admitted route and denies a route the release does not admit', () => {
    expect(routeRelease(ready, '/reports')).toEqual({ kind: 'allowed' });
    expect(routeRelease(ready, '/finance/invoices')).toEqual({ kind: 'denied', reason: 'NOT_ADMITTED' });
  });

  it('keeps the shell reachable in every state', () => {
    for (const status of ['idle', 'loading', 'nothing', 'error', 'ready'] as const) {
      expect(routeRelease(withStatus(status), '/help')).toEqual({ kind: 'allowed' });
    }
  });

  it('waits while discovery loads and lets anonymous visitors reach the sign-in guard', () => {
    expect(routeRelease(withStatus('loading'), '/reports')).toEqual({ kind: 'loading' });
    expect(routeRelease(withStatus('idle'), '/reports')).toEqual({ kind: 'allowed' });
  });

  it('says "not available" for a refusal and a retryable error for a failed check, never the same thing', () => {
    const retry = vi.fn();
    expect(routeRelease(withStatus('nothing'), '/reports')).toEqual({
      kind: 'denied',
      reason: 'NOTHING_AVAILABLE',
    });
    const failed = routeRelease(withStatus('error', retry), '/reports');
    expect(failed.kind).toBe('error');
    (failed as { retry: () => void }).retry();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('with the build flag off', () => {
  it('is inert: no provider, no request, everything admitted', () => {
    const { result } = renderHook(() => useReleaseAdmission());
    expect(result.current).toBe(INACTIVE_RELEASE_ADMISSION);
    expect(result.current.active).toBe(false);
    expect(result.current.admits('/any/route/at/all')).toBe(true);
    expect(result.current.admitsOperation('http.Any.op')).toBe(true);
    expect(fetchReleaseDiscovery).not.toHaveBeenCalled();
  });

  it.each(['false', 'TRUE', '1', 'yes', ''])('stays inert for the flag value %j', async (value) => {
    vi.resetModules();
    vi.stubEnv('VITE_RELEASE_DISCOVERY', value);
    const module = await import('@/hooks/useReleaseAdmission');
    expect(module.useReleaseAdmission).not.toBe(module.useLiveReleaseAdmission);
    const { result } = renderHook(() => module.useReleaseAdmission());
    expect(result.current.active).toBe(false);
  });

  it('selects the live implementation only for the exact value "true"', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_RELEASE_DISCOVERY', 'true');
    const module = await import('@/hooks/useReleaseAdmission');
    expect(module.useReleaseAdmission).toBe(module.useLiveReleaseAdmission);
  });
});

describe('useLiveReleaseAdmission', () => {
  it('waits for a signed-in user and requests nothing before one exists', async () => {
    authState.user = null;
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    expect(result.current.status).toBe('idle');
    expect(result.current.admits('/admin/subjects')).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchReleaseDiscovery).not.toHaveBeenCalled();
  });

  it('is loading, then admits exactly the modules whose operations are enabled', async () => {
    fetchReleaseDiscovery.mockResolvedValue(selected(SUBJECTS, YEARS));
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    expect(result.current.status).toBe('loading');
    expect(result.current.admits('/admin/subjects')).toBe(false);

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.admits('/admin/subjects')).toBe(true);
    // Class management needs three operations; one of three is not enough.
    expect(result.current.admits('/admin/classes')).toBe(false);
    expect(result.current.admits('/finance/invoices')).toBe(false);
    expect(result.current.admitsOperation(YEARS)).toBe(true);
    expect(result.current.admitsOperation(LEVELS)).toBe(false);
  });

  it('admits class management once all three of its operations are enabled', async () => {
    fetchReleaseDiscovery.mockResolvedValue(selected(CLASSES, LEVELS, YEARS));
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.admits('/admin/classes')).toBe(true);
    expect(result.current.admits('/admin/classes/new')).toBe(true);
    expect(result.current.admits('/admin/subjects')).toBe(false);
  });

  it.each([
    ['a refusal', { kind: 'UNAVAILABLE' } as ReleaseDiscoveryResult, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    ['no selected profile', { kind: 'NO_PROFILE_SELECTED' } as ReleaseDiscoveryResult, 'NO_PROFILE_SELECTED'],
  ])('means "nothing available" for %s, with sign-in and the shell untouched', async (_name, answer, reason) => {
    fetchReleaseDiscovery.mockResolvedValue(answer);
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('nothing'));
    expect(result.current.reason).toBe(reason);
    expect(result.current.admits('/admin/subjects')).toBe(false);
    expect(result.current.admits('/help')).toBe(true);
    expect(routeRelease(result.current, '/admin/subjects')).toEqual({
      kind: 'denied',
      reason: 'NOTHING_AVAILABLE',
    });
  });

  it('reports a failed check as a retryable error, then recovers when retried', async () => {
    fetchReleaseDiscovery.mockRejectedValue(new Error('Network Error'));
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'), { timeout: 4000 });
    expect(result.current.admits('/admin/subjects')).toBe(false);
    expect(routeRelease(result.current, '/admin/subjects').kind).toBe('error');

    fetchReleaseDiscovery.mockReset();
    fetchReleaseDiscovery.mockResolvedValue(selected(SUBJECTS));
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.admits('/admin/subjects')).toBe(true);
  });

  it('keeps one projection per user and does not reuse another user\'s', async () => {
    fetchReleaseDiscovery
      .mockResolvedValueOnce(selected(SUBJECTS))
      .mockResolvedValueOnce({ kind: 'NO_PROFILE_SELECTED' });
    const { Wrapper } = wrapper();
    const { result, rerender } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    authState.user = { id: 'user-2' };
    rerender();
    expect(result.current.admits('/admin/subjects')).toBe(false);
    await waitFor(() => expect(result.current.status).toBe('nothing'));
    expect(fetchReleaseDiscovery).toHaveBeenCalledTimes(2);
  });

  it('refetches when any call is refused by the release, but not more than once per window', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-07T12:00:00Z'));
    fetchReleaseDiscovery.mockResolvedValue(selected(SUBJECTS));
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(fetchReleaseDiscovery).toHaveBeenCalledTimes(1);

    act(() => dispatchReleaseRefusal());
    await waitFor(() => expect(fetchReleaseDiscovery).toHaveBeenCalledTimes(2));

    act(() => dispatchReleaseRefusal());
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(fetchReleaseDiscovery).toHaveBeenCalledTimes(2);

    vi.setSystemTime(new Date('2026-10-07T12:01:00Z'));
    act(() => dispatchReleaseRefusal());
    await waitFor(() => expect(fetchReleaseDiscovery).toHaveBeenCalledTimes(3));
  });

  it('asks the server once per refusal however many components use the hook', async () => {
    fetchReleaseDiscovery.mockResolvedValue(selected(SUBJECTS));
    const { Wrapper } = wrapper();
    const first = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    const second = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    await waitFor(() => expect(second.result.current.status).toBe('ready'));
    const before = fetchReleaseDiscovery.mock.calls.length;

    act(() => dispatchReleaseRefusal());
    await waitFor(() => expect(fetchReleaseDiscovery.mock.calls.length).toBe(before + 1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(fetchReleaseDiscovery.mock.calls.length).toBe(before + 1);
  });

  it('does not restart a failed read just because another component mounts', async () => {
    fetchReleaseDiscovery.mockRejectedValue(new Error('Network Error'));
    const { Wrapper } = wrapper();
    const first = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await waitFor(() => expect(first.result.current.status).toBe('error'), { timeout: 4000 });
    const attempts = fetchReleaseDiscovery.mock.calls.length;

    const second = renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(second.result.current.status).toBe('error');
    expect(first.result.current.status).toBe('error');
    expect(fetchReleaseDiscovery.mock.calls.length).toBe(attempts);
  });

  it('does not refetch on a refusal when no user is signed in', async () => {
    authState.user = null;
    const { Wrapper } = wrapper();
    renderHook(() => useLiveReleaseAdmission(), { wrapper: Wrapper });
    act(() => dispatchReleaseRefusal());
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(fetchReleaseDiscovery).not.toHaveBeenCalled();
  });
});
