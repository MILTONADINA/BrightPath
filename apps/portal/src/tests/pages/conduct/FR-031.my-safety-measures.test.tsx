/**
 * Feature 60 FR-031 / AC3: the assigned person sees the menu entry and their
 * own list; nobody else does, whatever their role label. Real guards, sidebar,
 * projection store and screen; sign-in and transport stubbed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ roles: [] as { role: string }[], get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: 'tenant-1', school_id: null },
    roles: state.roles,
    grantSchools: [],
    getCurrentOrganizationId: () => 'school-1',
    isLoading: false,
    hasRole: (role: string) => state.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import MySafetyMeasuresPage from '@/pages/conduct/authority/MySafetyMeasuresPage';

const HREF = '/admin/conduct/my-safety-measures';
const ID = 'conduct.measure_responsibility.own_list';
const LIST = '/disciplinary/conduct/my-safety-measures';

/** What the server answers a person: the id only with a current responsibility. */
function serves(assigned: boolean) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      const ids = assigned ? [ID] : [];
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    return {
      data: {
        data: assigned
          ? [{ id: 'r1', version: 2, person_name: 'Staff Four', partition: null, learner_name: 'Amani Test', expires_at: null, may_decide: false }]
          : [],
        nextCursor: null,
      },
    };
  });
}

function app(entry: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<><AppSidebar /><Outlet /></>}>
              <Route path={HREF} element={<RBACRoute path={HREF}><MySafetyMeasuresPage /></RBACRoute>} />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const links = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.get.mockReset();
});

const LABELS: [string, { role: string }[]][] = [
  ['no role label', []],
  ['the teacher label', [{ role: 'teacher' }]],
  ['the school administrator label', [{ role: 'school_admin' }]],
];

describe.each(LABELS)('a person with %s', (_label, roles) => {
  it('who is assigned opens the page from the menu and sees the responsibility', async () => {
    state.roles = roles;
    serves(true);
    app('/start');
    await waitFor(() => expect(links()).toContain(HREF));
    fireEvent.click(screen.getAllByRole('link').find((a) => a.getAttribute('href') === HREF)!);
    expect(await screen.findByText('Staff Four: safety of Amani Test')).toBeInTheDocument();
    expect(state.get).toHaveBeenCalledWith(LIST, { params: { limit: 50 } });
  });

  it('who is not assigned sees no entry and cannot open the address', async () => {
    state.roles = roles;
    serves(false);
    const settle = () => new Promise((resolve) => setTimeout(resolve, 200));
    const menu = app('/start');
    await settle();
    expect(links()).not.toContain(HREF);
    menu.unmount();
    app(HREF);
    await settle();
    expect(screen.queryByRole('heading', { name: 'My safety measures' })).toBeNull();
    expect(state.get).not.toHaveBeenCalledWith(LIST, expect.anything());
  });
});
