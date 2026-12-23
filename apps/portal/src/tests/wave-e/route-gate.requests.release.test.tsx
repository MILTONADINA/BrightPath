/**
 * Feature 41 FR-010 route gate (AC3): with the real screens and the real
 * transport, a screen held back by the gate makes no request at all. Only the
 * transport adapter is replaced, so every call a mounted screen makes is seen.
 * The positive cases show the same screens do call once admitted. Uncatalogued
 * opening operations get a fixture requirement ("as if catalogued").
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes, useRoutes } from 'react-router-dom';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const auth = {
    user: { id: 'u1' }, roles: [] as { role: string }[],
    profile: { id: 'u1', tenant_id: 't1' }, isLoading: false,
    refreshUserData: async () => undefined,
    hasRole: (role: string) => auth.roles.some((r) => r.role === role),
    hasAnyRole: (names: string[]) => auth.roles.some((r) => names.includes(r.role)),
  };
  const state = {
    auth, requests: [] as string[], admitted: [] as string[],
    answer: 'ready' as 'ready' | 'pending' | 'fail',
  };
  const fixtures = <T extends Record<string, { operations: Readonly<Record<string, string | null>> }>>(all: T): T =>
    Object.fromEntries(Object.entries(all).map(([href, d]) => [href, {
      ...d,
      operations: Object.fromEntries(Object.entries(d.operations).map(([name, r]) => [name, r ?? `FX:${name}`])),
    }])) as T;
  return { state, fixtures };
});

vi.mock('@/components/navigation/capability-projection/teacherDeclarations.teaching', async (original) => {
  const mod = await original<Record<string, never>>();
  return { TEACHING_DECLARATIONS: h.fixtures(mod.TEACHING_DECLARATIONS) };
});
vi.mock('@/components/navigation/capability-projection/teacherDeclarations.records', async (original) => {
  const mod = await original<Record<string, never>>();
  return { RECORDS_DECLARATIONS: h.fixtures(mod.RECORDS_DECLARATIONS) };
});
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => h.state.auth }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => true, isLoading: false, subscription: null }),
}));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: async () => ({}) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => undefined }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, shouldRedirect: false, redirectPath: null, error: null, refetch: () => undefined }),
}));
vi.mock('@/lib/api/profile', async (original) => ({
  ...await original<Record<string, unknown>>(),
  fetchPasswordChangeStatus: async () => ({ must_change_password: false }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { backendApi } from '@/lib/api/backend-api-client';
import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const PROJECTION = '/me/capabilities';
const adapter = async (config: InternalAxiosRequestConfig) => {
  const url = config.url ?? '';
  h.state.requests.push(url);
  const reply = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
  // A screen's own reads stay pending: only that they were made matters here.
  if (url !== PROJECTION || h.state.answer === 'pending') return new Promise<never>(() => undefined);
  if (h.state.answer === 'fail') throw new AxiosError('offline', 'ERR_NETWORK', config);
  return reply({
    release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
    items: h.state.admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  });
};
const original = backendApi.defaults.adapter;
const screenRequests = () => h.state.requests.filter((url) => url !== PROJECTION);

function Table() {
  return useRoutes([...teacherRoutes, ...sharedRoutes]);
}
const open = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><Table /></MemoryRouter>
  </QueryClientProvider>,
);
// A mounted screen calls within this window (see the positive control); a held-back one never does.
const expectNoScreenRequest = () => expect(
  waitFor(() => expect(screenRequests().length).toBeGreaterThan(0), { timeout: 1500 }),
).rejects.toThrow();

/** [address, owning role, requirements of the opening operations] */
const SCREENS: [string, string, string[]][] = [
  ['/students', 'admin', ['FX:StudentsController_findAll', 'FX:StudentsController_getStats']],
  ['/teacher/attendance/configured', 'teacher',
    ['BP-ATTENDANCE-POLICY-001', 'FX:AttendanceMarkableClassesController_findMarkableClasses']],
  ['/teacher/my-classes', 'teacher',
    ['FX:StaffByUserController_findByUserId', 'FX:TeacherClassesController_getTeacherClasses']],
];
// /teacher/my-classes is not on the release screen list, so the route guard itself
// refuses it in a release build; it is listed here for the held-back cases only.
const ADMITTABLE = SCREENS.slice(0, 2);

// Compile the lazy screens first, so that a mounted screen appears well inside
// the settle time and "no request" cannot pass just because it had not loaded.
beforeAll(async () => {
  await Promise.all([
    import('@/pages/Students'),
    import('@/pages/attendance/ConfiguredSessionMark'),
    import('@/pages/teacher/MyClasses'),
  ]);
}, 120_000);

beforeEach(() => {
  vi.stubEnv('MODE', 'production');
  backendApi.defaults.adapter = adapter;
});
afterEach(() => {
  cleanup();
  vi.stubEnv('MODE', 'test');
  backendApi.defaults.adapter = original;
  __resetProjectionStoreForTests();
  h.state.requests = [];
  h.state.admitted = [];
  h.state.answer = 'ready';
});

describe('a screen the gate holds back makes no request', () => {
  it.each(SCREENS)('%s: without the admission', async (path, role) => {
    h.state.auth.roles = [{ role }];
    open(path);
    await expectNoScreenRequest();
  });

  it.each(ADMITTABLE)('%s: while the projection is loading, then unavailable', async (path, role, requirements) => {
    h.state.auth.roles = [{ role }];
    h.state.admitted = requirements;
    h.state.answer = 'pending';
    open(path);
    await expectNoScreenRequest();
    cleanup();
    __resetProjectionStoreForTests();
    h.state.answer = 'fail';
    open(path);
    // The shared transport retries a network failure before it gives up.
    expect(await screen.findByRole('alert', undefined, { timeout: 20000 })).toHaveTextContent('Could not load. Try again.');
    await expectNoScreenRequest();
  });

  it.each(ADMITTABLE)('%s: positive control, the admitted screen does call', async (path, role, requirements) => {
    h.state.auth.roles = [{ role }];
    h.state.admitted = requirements;
    open(path);
    await waitFor(() => expect(screenRequests().length).toBeGreaterThan(0), { timeout: 5000 });
  });
});

describe("behind the app's ProtectedRoute, a role that does not own the screen", () => {
  const openInApp = (path: string) => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route element={<ProtectedRoute />}><Route path="*" element={<Table />} /></Route></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const [path, , requirements] = SCREENS[0];

  it('without the admission: the not-available state and no screen request', async () => {
    h.state.auth.roles = [{ role: 'parent' }];
    openInApp(path);
    expect(await screen.findByRole('heading', { level: 1, name: 'Not available' })).toBeTruthy();
    await expectNoScreenRequest();
  });

  it('with the admission: the screen mounts and calls', async () => {
    h.state.auth.roles = [{ role: 'parent' }];
    h.state.admitted = requirements;
    openInApp(path);
    await waitFor(() => expect(screenRequests().length).toBeGreaterThan(0), { timeout: 5000 });
  });
});
