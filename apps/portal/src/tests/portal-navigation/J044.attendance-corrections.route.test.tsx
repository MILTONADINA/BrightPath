/**
 * J044 (feature 31 rules 16 to 20): the person who holds only the grant reaches
 * each correction screen from the menu and completes the act. The real route
 * table, gate, projection read, sidebar and pages; only the network and the
 * signed-in session are stand-ins.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, MemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  admitted: [] as string[],
  secondPerson: false,
  lose: 0,
  posts: [] as InternalAxiosRequestConfig[],
}));

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' }, roles: [], profile: { id: 'u1', tenant_id: 't1' }, isLoading: false,
    refreshUserData: async () => undefined, hasRole: () => false, getCurrentOrganizationId: () => 'school-1',
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true, isLoading: false }) }));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: async () => ({}) }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, shouldRedirect: false, redirectPath: null, error: null, refetch: () => undefined }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => undefined }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

import { backendApi } from '@/lib/api/backendApi';
import { sharedRoutes } from '@/routes/shared.routes';
import { useProjectedNavigation } from '@/components/navigation/capability-projection/useProjectedNavigation';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import '@/pages/attendance/AttendanceCorrections';
import '@/pages/attendance/AttendanceCorrectionApprovals';

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const CORRECT = '/attendance/corrections';
const APPROVE = '/attendance/correction-approvals';
const page = (data: unknown[]) => ({ data, meta: { limit: 50, hasMore: false, nextCursor: null } });

function answer(url: string): unknown {
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: h.admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    };
  }
  if (url === '/attendance/correctable-classes') return page([{ id: 'c1', name: 'Grade Four Blue' }]);
  if (url === '/attendance/correctable-classes/c1/registers') return page([{ id: 'r1', date: '2026-12-22', status: 'submitted' }]);
  if (url === '/attendance/records/r1/correction-sheet') {
    return {
      record_id: 'r1', date: '2026-12-22', register_status: 'submitted', window_closes_at: '2027-02-01T00:00:00Z',
      window_open: true, second_person_required: h.secondPerson,
      marks: page([{
        student_id: 's1', learner_name: 'Amina Otieno', status: 'absent', version_no: 1,
        original_status: 'absent', pending: false, history: [],
      }]),
    };
  }
  if (url === '/attendance/correction-requests') {
    return page([{
      request_id: 'q1', learner_name: 'Amina Otieno', date: '2026-12-22', own_request: false,
      base_version_no: 1, base_status: 'absent', status: 'present', reason: 'Arrived before the bell',
    }]);
  }
  throw new Error(`Unexpected request: ${url}`);
}

beforeEach(() => {
  h.posts.length = 0;
  h.lose = 0;
  h.secondPerson = false;
  h.admitted = ['BP-ATTENDANCE-CORRECT-001'];
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'post') {
      h.posts.push(config);
      if (h.lose > 0) {
        h.lose -= 1;
        throw new AxiosError('lost', 'ECONNABORTED', config);
      }
      return { data: {}, status: 201, statusText: 'Created', headers: {}, config };
    }
    return { data: answer(config.url ?? ''), status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterEach(() => {
  cleanup();
  __resetProjectionStoreForTests();
});

function withQueries({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
}

function open(path: string) {
  render(<RouterProvider router={createMemoryRouter(sharedRoutes, { initialEntries: [path] })} />, { wrapper: withQueries });
}

async function menu() {
  const hook = renderHook(() => useProjectedNavigation(), {
    wrapper: ({ children }) => <MemoryRouter>{withQueries({ children })}</MemoryRouter>,
  });
  await waitFor(() => expect(hook.result.current.projectionUsable).toBe(true));
  return hook.result.current.navigationItems.map(({ label, href }) => ({ label, href }));
}

async function choose(option: string, reason: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Grade Four Blue' }));
  fireEvent.click(await screen.findByRole('button', { name: '2026-12-22 (submitted)' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Correct Amina Otieno' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Corrected mark' }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: reason } });
}

describe('J044 correct attendance from the menu', () => {
  it.each([
    ['BP-ATTENDANCE-CORRECT-001', CORRECT, 'Correct Attendance'],
    ['BP-ATTENDANCE-POLICY-001', APPROVE, 'Approve Attendance Corrections'],
  ])('offers the entry only with %s', async (grant, href, label) => {
    h.admitted = [grant];
    expect(await menu()).toContainEqual({ label, href });

    cleanup();
    __resetProjectionStoreForTests();
    h.admitted = ['BP-ATTENDANCE-SESSION-001'];
    expect((await menu()).map((entry) => entry.href)).not.toContain(href);
  });

  it('records a correction chosen from lists, keeping one intent through a lost answer', async () => {
    h.lose = 1;
    open(CORRECT);
    await choose('present', 'Arrived before the bell');
    fireEvent.click(screen.getByRole('button', { name: 'Record correction' }));
    await screen.findByText(/No answer came back/);
    fireEvent.click(screen.getByRole('button', { name: 'Record correction' }));
    await screen.findByText(/The correction was recorded/);

    expect(h.posts.map((post) => post.url)).toEqual(Array(2).fill('/attendance/records/r1/corrections'));
    const [first, second] = h.posts.map((post) => JSON.parse(post.data as string) as Record<string, unknown>);
    expect(second).toEqual(first);
    expect(first).toMatchObject({ student_id: 's1', base_version_no: 1, base_status: 'absent', status: 'present' });
    expect(h.posts[1].headers['Idempotency-Key']).toBe(first.intent_id);
  });

  it('sends for approval where the policy asks for a second person', async () => {
    h.secondPerson = true;
    open(CORRECT);
    await choose('late', 'Came late');
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await screen.findByText('The correction is waiting for a second person.');
    expect(h.posts.map((post) => post.url)).toEqual(['/attendance/records/r1/correction-requests']);
  });

  it('lets the second person approve what they reviewed', async () => {
    h.admitted = ['BP-ATTENDANCE-POLICY-001'];
    open(APPROVE);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve Amina Otieno' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Decision reason' }), { target: { value: 'Checked' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
    await waitFor(() => expect(h.posts).toHaveLength(1));
    expect(h.posts[0].url).toBe('/attendance/correction-requests/q1/decision');
    expect(JSON.parse(h.posts[0].data as string)).toMatchObject({ decision: 'approve', base_version_no: 1, reason: 'Checked' });
  });
});
