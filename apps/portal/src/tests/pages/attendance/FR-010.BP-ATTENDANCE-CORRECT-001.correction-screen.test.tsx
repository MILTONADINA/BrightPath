/**
 * Feature 31 record boundaries, FR-010 (BP-ATTENDANCE-CORRECT-001) on the
 * portal: a teacher commits a register on the routed marking screen and
 * corrects one mark with a reason. The request that leaves the portal is
 * checked as sent; only the network is faked. The backend proves the rest of
 * the row (backend/src/attendance/FR-010.BP-ATTENDANCE-CORRECT-001.spec.ts).
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import {
  __resetProjectionStoreForTests,
  snapshotProjection,
} from '@/components/navigation/capability-projection/capabilityProjectionStore';
// Loaded up front so the route's lazy import resolves at once.
import '@/pages/attendance/ConfiguredSessionMark';
import type { CommittedRegisterView } from '@/lib/api/attendance-configured-register';
import { emittable } from '@/tests/support/capability-stand-in';

// The whole route tree renders here; a loaded machine needs more than 1 s.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const CORRECT = 'BP-ATTENDANCE-CORRECT-001';
const cohort = '11111111-1111-4111-8111-111111111111';
const first = '22222222-2222-4222-8222-222222222222';
const second = '33333333-3333-4333-8333-333333333333';
const sessionId = '55555555-5555-4555-8555-555555555555';
const commitId = '66666666-6666-4666-8666-666666666666';
const session = {
  id: sessionId, organization_id: 'school-1', cohort_id: cohort, session_date: '2026-12-22',
  configured_session_id: 'morning', policy_version_id: 'policy-1', roster_version: 2,
  status: 'open', opened_at: '2026-12-22T08:00:00Z',
};
const page = <T,>(data: T[]) => ({ data, meta: { limit: 50, hasMore: false, nextCursor: null } });

/** What the server holds: whether the register is committed, and the second learner's mark. */
const server = { committed: false, second: { status: 'ABSENT' as 'ABSENT' | 'EXCUSED', version_no: 1 } };

const commit = {
  commit_id: commitId, session_id: sessionId, intent_id: 'intent-1', effect_id: 'effect-1',
  base_roster_version: 2, policy_version_id: 'policy-1', entry_count: 2, status: 'committed' as const,
  committed_at: '2026-12-22T08:05:00Z',
};

/** GET /attendance/configured-sessions/{id}/commit as CommittedSessionViewDto serves it, with history. */
function register() {
  const at = '2026-12-22T08:05:00Z';
  const mark = (learner_id: string, committed: 'PRESENT' | 'ABSENT', current: 'PRESENT' | 'ABSENT' | 'EXCUSED', version_no: number) => ({
    learner_id, committed_status: committed, current_status: current, version_no,
    versions: [
      { version_no: 1, status: committed, recorded_at: at },
      ...(version_no > 1 ? [{ version_no, status: current, recorded_at: at }] : []),
    ],
  });
  return {
    pagination: 'LIVE_KEYSET' as const,
    ...commit,
    committed_by: { person_id: '77777777-7777-4777-8777-777777777777', display_name: 'A. Teacher' },
    marks: {
      pagination: 'LIVE_KEYSET' as const,
      paging_mode: 'LIVE_KEYSET' as const,
      data: [
        mark(first, 'PRESENT', 'PRESENT', 1),
        mark(second, 'ABSENT', server.second.status, server.second.version_no),
      ],
      meta: { limit: 50, hasMore: false, nextCursor: null },
    },
    // The route's page carries `pagination` too; the portal type does not name it.
  } satisfies CommittedRegisterView & { pagination: 'LIVE_KEYSET'; marks: { pagination: 'LIVE_KEYSET' } };
}

function answer(config: InternalAxiosRequestConfig): unknown {
  const url = config.url ?? '';
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: [...emittable(h.admitted)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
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
  const current = { ...session, status: server.committed ? 'committed' : session.status };
  if (url === '/attendance/configured-sessions') return current;
  if (url === `/attendance/configured-sessions/${sessionId}`) return current;
  if (url === `/attendance/configured-sessions/${sessionId}/commit`) return register();
  if (url === `/attendance/configured-sessions/${sessionId}/roster`) {
    return page([first, second].map((learner_id) => ({ learner_id, status: 'UNMARKED' })));
  }
  if (url === `/attendance/configured-sessions/${sessionId}/commits`) {
    server.committed = true;
    return commit;
  }
  if (url === `/attendance/commits/${commitId}/corrections`) {
    server.second = { status: 'EXCUSED', version_no: 2 };
    return { commit_id: commitId, learner_id: second, version_no: 2, status: 'EXCUSED' };
  }
  throw new Error(`Unexpected request: ${url}`);
}

const corrections = () => h.requests.filter((request) => request.url?.endsWith('/corrections'));

beforeEach(() => {
  h.requests.length = 0;
  server.committed = false;
  server.second = { status: 'ABSENT', version_no: 1 };
  window.sessionStorage.clear();
  backendApi.defaults.adapter = async (config) => {
    h.requests.push(config);
    return { data: answer(config), status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterEach(() => {
  cleanup();
  __resetProjectionStoreForTests();
});

/** Opens the routed screen and the morning session. */
async function openSession(path: string) {
  const router = createMemoryRouter([...teacherRoutes, ...sharedRoutes], {
    initialEntries: [`${path}?cohort=${cohort}&date=2026-12-22`],
  });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Session' }));
  fireEvent.click(await screen.findByRole('option', { name: 'morning' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open session' }));
}

/** The rows of the committed marks list. */
async function committedMarks() {
  const list = await screen.findByRole('region', { name: 'Committed marks' });
  return within(list).getAllByRole('listitem');
}

/** Opens the routed screen, marks both learners and commits the register. */
async function commitRegister(path: string) {
  await openSession(path);
  await screen.findByLabelText('Session roster');
  for (const [learner, label] of [[first, 'Present'], [second, 'Absent']]) {
    fireEvent.click(within(screen.getByTestId(`roster-row-${learner}`))
      .getByRole('button', { name: new RegExp(`^${label} for`) }));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Commit attendance' }));
  await screen.findByTestId('commit-success');
  return committedMarks();
}

const ROUTES = [
  ['/teacher/attendance/configured', 'teacher'],
  ['/attendance/configured/mark', 'admin'],
];

describe('BP-ATTENDANCE-CORRECT-001 FR-010 feature 31 correction from the configured marking screen', () => {
  it.each(ROUTES)(
    'BP-ATTENDANCE-CORRECT-001 FR-010: %s posts one reasoned correction of one mark and shows the new version',
    async (path, role) => {
      h.role = role;
      h.admitted = [CORRECT];
      const marks = await commitRegister(path);
      expect(marks[1]).toHaveTextContent('Absent, version 1');

      fireEvent.click(await within(marks[1]).findByRole('button', { name: 'Correct with reason' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Corrected status' }));
      fireEvent.click(await screen.findByRole('option', { name: 'Excused' }));
      fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
        target: { value: 'Note from the guardian' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));

      await within(dialog).findByTestId('correction-committed');
      expect(corrections()).toHaveLength(1);
      const [sent] = corrections();
      expect(sent.method).toBe('post');
      expect(sent.url).toBe(`/attendance/commits/${commitId}/corrections`);
      const body = JSON.parse(String(sent.data));
      expect(body).toEqual({
        learner_id: second, base_version_no: 1, status: 'EXCUSED',
        reason: 'Note from the guardian', intent_id: expect.any(String),
      });
      expect(sent.headers['Idempotency-Key']).toEqual(expect.any(String));
      await waitFor(() => expect(marks[1]).toHaveTextContent('Excused, version 2'));
      expect(marks[0]).toHaveTextContent('Present, version 1');
    },
  );

  it.each(ROUTES)(
    'BP-ATTENDANCE-CORRECT-001 FR-010: %s still lists the committed marks after a reload and sends the correction',
    async (path, role) => {
      h.role = role;
      h.admitted = [CORRECT];
      await commitRegister(path);
      // A reload: nothing from the commit response survives it.
      cleanup();
      __resetProjectionStoreForTests();
      window.sessionStorage.clear();
      await openSession(path);
      const marks = await committedMarks();
      expect(marks[1]).toHaveTextContent('Absent, version 1');

      fireEvent.click(await within(marks[1]).findByRole('button', { name: 'Correct with reason' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Corrected status' }));
      fireEvent.click(await screen.findByRole('option', { name: 'Excused' }));
      fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
        target: { value: 'Note from the guardian' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));

      await within(dialog).findByTestId('correction-committed');
      expect(corrections()).toHaveLength(1);
      expect(JSON.parse(String(corrections()[0].data))).toMatchObject({
        learner_id: second, base_version_no: 1, status: 'EXCUSED',
      });
    },
  );

  it.each(ROUTES)(
    'BP-ATTENDANCE-CORRECT-001 FR-010: %s offers no correction to a person without the operation',
    async (path, role) => {
      h.role = role;
      // May read the committed register, but not correct it. With neither capability the
      // register is not available at all (the route refuses the read).
      h.admitted = ['BP-ATTENDANCE-PROJECTION-001'];
      const marks = await commitRegister(path);
      expect(marks[1]).toHaveTextContent('Absent, version 1');
      // The admission read has answered, so the absence is a refusal, not a wait.
      await waitFor(() => expect(snapshotProjection('u1:t1')?.status).toBe('ready'));
      expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
      expect(corrections()).toEqual([]);
    },
  );
});
