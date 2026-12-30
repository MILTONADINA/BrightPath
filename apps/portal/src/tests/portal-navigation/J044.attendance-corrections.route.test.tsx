/**
 * J044 (features/feature-31-record-boundaries.md FR-044-AC-004): the menu entry
 * and the routed correction screen. The real route table, gate, projection read,
 * sidebar and page; only the network and the signed-in session are stand-ins.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, MemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  admitted: [] as string[],
  failures: 0,
  requests: [] as InternalAxiosRequestConfig[],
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

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const SCREEN = '/attendance/corrections';
const sessionId = '55555555-5555-4555-8555-555555555555';
const learner = '22222222-2222-4222-8222-222222222222';
const listed = {
  data: [{
    session_id: sessionId, cohort_id: '11111111-1111-4111-8111-111111111111', class_name: 'Grade Four Blue',
    session_date: '2026-12-22', configured_session_id: 'morning',
  }],
  meta: { limit: 25, hasMore: false, nextCursor: null },
};
const record = {
  commit_id: '66666666-6666-4666-8666-666666666666', session_id: sessionId, intent_id: 'intent-1',
  effect_id: 'effect-1', base_roster_version: 1, policy_version_id: 'policy-1', entry_count: 1,
  status: 'committed', committed_at: '2026-12-22T08:05:00Z',
  committed_by: { person_id: '99999999-9999-4999-8999-999999999999', display_name: 'Amina Otieno' },
  marks: {
    paging_mode: 'LIVE_KEYSET', meta: { limit: 50, hasMore: false, nextCursor: null },
    data: [{ learner_id: learner, committed_status: 'ABSENT', current_status: 'ABSENT', version_no: 1 }],
  },
};

function answer(url: string): unknown {
  if (url === '/me/capabilities') {
    return {
      release_state: 'ADMITTED', reason_code: 'x', surface: 'portal',
      items: h.admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    };
  }
  if (url === '/attendance/commits') {
    if (h.failures > 0) {
      h.failures -= 1;
      throw new Error('server error');
    }
    return listed;
  }
  if (url === `/attendance/configured-sessions/${sessionId}/commit`) return record;
  throw new Error(`Unexpected request: ${url}`);
}

beforeEach(() => {
  h.requests.length = 0;
  h.failures = 0;
  h.admitted = ['BP-ATTENDANCE-CORRECT-001'];
  backendApi.defaults.adapter = async (config) => {
    h.requests.push(config);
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

function open() {
  const router = createMemoryRouter(sharedRoutes, { initialEntries: [SCREEN] });
  render(<RouterProvider router={router} />, { wrapper: withQueries });
}

async function sidebarEntries() {
  const hook = renderHook(() => useProjectedNavigation(), {
    wrapper: ({ children }) => <MemoryRouter>{withQueries({ children })}</MemoryRouter>,
  });
  await waitFor(() => expect(hook.result.current.projectionUsable).toBe(true));
  return hook.result.current.navigationItems.map(({ label, href }) => ({ label, href }));
}

describe('J044 FR-044-AC-004 correct attendance from the menu', () => {
  it('offers the entry only with BP-ATTENDANCE-CORRECT-001', async () => {
    expect(await sidebarEntries()).toContainEqual({ label: 'Correct Attendance', href: SCREEN });

    cleanup();
    __resetProjectionStoreForTests();
    h.admitted = ['BP-ATTENDANCE-SESSION-001'];
    expect((await sidebarEntries()).map((entry) => entry.href)).not.toContain(SCREEN);
  });

  it('lists the sessions and opens the chosen register, with no typed id', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Open register: 2026-12-22 Grade Four Blue morning' }));

    const region = await screen.findByRole('region', { name: 'Committed record' });
    await within(region).findByText('Marks committed: 1');
    expect(region).toHaveTextContent('Absent, version 1');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('shows a failed list as a failure with a retry, never as none', async () => {
    h.failures = 1;
    open();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No committed session is open to you.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('button', { name: /Open register/ });
  });
});
