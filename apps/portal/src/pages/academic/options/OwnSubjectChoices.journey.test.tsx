/**
 * J081 AC1: the learner's own entry follows the linked learner record the server
 * projects (`academic.options.mine`), never a role label. Real guards, sidebar,
 * capability hook, projection store and screen; sign-in and transport stubbed.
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
import SubjectOptions from './SubjectOptions';

const HREF = '/student/subject-options';
const ROWS: Record<string, unknown[]> = {
  schools: [{ id: 'school', name: 'Hill School' }],
  students: [{ id: 'learner', name: 'Amani' }],
  groups: [{
    id: 'group', name: 'Languages', version: 1, subjects: ['FR'], subjectNames: ['French'],
    minimum: 1, maximum: 1, prerequisites: [], exclusions: [],
  }],
};

/** What the server answers a person: `mine` only where a live learner link exists. */
function serves(linked: boolean) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      const ids = linked ? ['academic.options.mine'] : [];
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    const kind = new URLSearchParams(url.split('?')[1]).get('kind') ?? '';
    return { data: { data: ROWS[kind] ?? [], meta: { nextCursor: null } } };
  });
  state.post.mockResolvedValue({ data: { id: 'selection' } });
}

function app(entry: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<><AppSidebar /><Outlet /></>}>
              <Route path={HREF} element={<RBACRoute path={HREF}><SubjectOptions /></RBACRoute>} />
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
  state.post.mockReset();
});

const LABELS: [string, { role: string }[]][] = [
  ['no role label', []],
  ['the student label', [{ role: 'student' }]],
  ['another label', [{ role: 'parent' }]],
];

describe.each(LABELS)('J081 AC1 a person with %s', (_label, roles) => {
  it('who is a linked learner sees the entry, opens the page and proposes a choice', async () => {
    state.roles = roles;
    serves(true);
    app('/start');
    await waitFor(() => expect(links()).toContain(HREF));
    fireEvent.click(screen.getAllByRole('link').find((a) => a.getAttribute('href') === HREF)!);
    for (const name of ['Hill School', 'Amani', 'Languages'])
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'French (FR)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit for confirmation' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledWith(
      '/subject-options/propose',
      expect.objectContaining({ organizationId: 'school', studentId: 'learner', subjects: ['FR'] }),
      expect.any(Object),
    ));
  });
});

describe.each(LABELS.slice(0, 2))('J081 AC1 without a link, a person with %s', (_label, roles) => {
  it('sees no entry and cannot open the address', async () => {
    state.roles = roles;
    serves(false);
    app(HREF);
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(links()).not.toContain(HREF);
    expect(screen.queryByRole('heading', { name: 'My subject choices' })).toBeNull();
  });
});
