/**
 * J045: the committed record of a session on the routed screens. The real route
 * tables, RBACRoute, release route gate, projection read and marking page, in a
 * release build: who committed, how many marks and which learners come from
 * the committed-record read.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  role: 'teacher',
  admitted: [] as string[],
  requests: [] as InternalAxiosRequestConfig[],
}));

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
// The markable-classes read has no catalogue requirement yet, so a release build
// cannot open these routes today. It is given one here, as route-gate.release
// does; everything else in the declaration is the product's.
vi.mock('@/components/navigation/capability-projection/teacherDeclarations.teaching', async (original) => {
  const mod = await original<typeof import('@/components/navigation/capability-projection/teacherDeclarations.teaching')>();
  const entry = mod.TEACHING_DECLARATIONS['/teacher/attendance/configured'];
  return {
    TEACHING_DECLARATIONS: {
      ...mod.TEACHING_DECLARATIONS,
      '/teacher/attendance/configured': {
        ...entry,
        operations: { ...entry.operations, AttendanceMarkableClassesController_findMarkableClasses: 'FX:markable' },
      },
    },
  };
});
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' }, roles: [{ role: h.role }], profile: { id: 'u1', tenant_id: 't1' },
    isLoading: false, refreshUserData: async () => undefined, hasRole: (role: string) => role === h.role,
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true, isLoading: false }) }));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: async () => ({}) }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, shouldRedirect: false, redirectPath: null, error: null, refetch: () => undefined }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => undefined }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
// Loaded up front so the route's lazy import resolves at once.
import '@/pages/attendance/ConfiguredSessionMark';

// The whole route tree renders here; a loaded machine needs more than 1 s.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const cohort = '11111111-1111-4111-8111-111111111111';
const first = '22222222-2222-4222-8222-222222222222';
const second = '33333333-3333-4333-8333-333333333333';
const third = '44444444-4444-4444-8444-444444444444';
const sessionId = '55555555-5555-4555-8555-555555555555';
const session = {
  id: sessionId, organization_id: 'school-1', cohort_id: cohort, session_date: '2026-12-22',
  configured_session_id: 'morning', policy_version_id: 'policy-1', roster_version: 2,
  status: 'committed', opened_at: '2026-12-22T08:00:00Z',
};
const page = <T,>(data: T[]) => ({ data, meta: { limit: 50, hasMore: false, nextCursor: null } });
const mark = (learner_id: string, status: string) => ({
  learner_id, committed_status: status, current_status: status, version_no: 1,
});
/** The record holds the second and third learner only; the roster holds all three. */
const record = {
  commit_id: '66666666-6666-4666-8666-666666666666', session_id: sessionId, intent_id: 'intent-1',
  effect_id: 'effect-1', base_roster_version: 2, policy_version_id: 'policy-1', entry_count: 2,
  status: 'committed', committed_at: '2026-12-22T08:05:00Z',
  committed_by: { person_id: '99999999-9999-4999-8999-999999999999', display_name: 'Amina Otieno' },
  marks: { paging_mode: 'LIVE_KEYSET', ...page([mark(second, 'ABSENT'), mark(third, 'PRESENT')]) },
};

function answer(url: string): unknown {
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: h.admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    };
  }
  if (url === '/attendance/markable-classes') return page([{ id: cohort }]);
  if (url === '/classes') {
    return { data: [{ id: cohort, name: 'Grade Four Blue' }], meta: { page: 1, limit: 100, total: 1, totalPages: 1 } };
  }
  if (url === '/attendance/policies/current') {
    return { id: 'policy-1', configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] } };
  }
  if (url === '/attendance/configured-sessions') return session;
  if (url === `/attendance/configured-sessions/${sessionId}`) return session;
  if (url === `/attendance/configured-sessions/${sessionId}/roster`) {
    return page([first, second, third].map((learner_id) => ({ learner_id, status: 'PRESENT' })));
  }
  if (url === `/attendance/configured-sessions/${sessionId}/commit`) return record;
  throw new Error(`Unexpected request: ${url}`);
}

beforeEach(() => {
  vi.stubEnv('MODE', 'production');
  h.requests.length = 0;
  h.admitted = [
    'BP-ATTENDANCE-POLICY-001', 'BP-ATTENDANCE-PROJECTION-001', 'BP-ATTENDANCE-SESSION-001', 'FX:markable',
  ];
  backendApi.defaults.adapter = async (config) => {
    h.requests.push(config);
    return { data: answer(config.url ?? ''), status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterEach(() => {
  cleanup();
  vi.stubEnv('MODE', 'test');
  __resetProjectionStoreForTests();
});

describe('J045 committed record on the routed screens', () => {
  it.each([
    ['/teacher/attendance/configured', 'teacher'],
    ['/attendance/configured/mark', 'admin'],
  ])('%s shows who committed, the count and the learners from the read', async (path, role) => {
    h.role = role;
    const router = createMemoryRouter([...teacherRoutes, ...sharedRoutes], {
      initialEntries: [`${path}?cohort=${cohort}&date=2026-12-22`],
    });
    render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);

    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
    fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }));

    const region = await screen.findByRole('region', { name: 'Committed record' });
    await within(region).findByText('Marks committed: 2');
    expect(region).toHaveTextContent('Committed by: Amina Otieno');
    const marks = within(region).getAllByRole('listitem');
    expect(marks).toHaveLength(2);
    expect(marks[0]).toHaveTextContent('Learner 2 (33333333)');
    expect(marks[0]).toHaveTextContent('Absent, version 1');
    expect(marks[1]).toHaveTextContent('Learner 3 (44444444)');
    expect(marks[1]).toHaveTextContent('Present, version 1');
    expect(h.requests.filter((request) => request.url?.endsWith('/commit'))).toHaveLength(1);
  });
});
