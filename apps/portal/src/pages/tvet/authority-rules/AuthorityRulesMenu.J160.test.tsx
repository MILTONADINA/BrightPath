/**
 * J160-AUTHORITY-DATA: a person with no role label reaches the authority rules
 * screen from the sidebar by a school capability alone; without one there is no
 * entry and the screen stays shut. Real sidebar, route guards and projection
 * store; only the transport and the signed-in person are replaced.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: 'tenant-1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentOrganizationId: () => 'school-1',
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    shouldRedirect: false,
    redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => false }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: vi.fn(async () => undefined),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: state.get,
    post: state.post,
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/web-session/session-mode', () => ({
  isBffSessionMode: () => true,
  getPortalSessionMode: () => 'bff',
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import AuthorityRulesPage from './AuthorityRulesPage';

const PAGE = '/tvet/authority-rules';

function backend(ids: string[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED',
          reason_code: 'admitted',
          surface: 'portal',
          items: ids.map((operation_id) => ({
            operation_id,
            release_state: 'ADMITTED',
            reason_code: 'admitted',
          })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    return { data: { items: [], next_cursor: null } };
  });
}

function open(path: string) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <AppSidebar />
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route
              path={PAGE}
              element={
                <RBACRoute path={PAGE}>
                  <AuthorityRulesPage />
                </RBACRoute>
              }
            />
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const entry = () => screen.queryAllByRole('link', { name: /Authority rules/i });
const HEADING = 'Accreditor, regulator and programme rules';

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.get.mockReset();
});

describe('J160-AUTHORITY-DATA: the way in', () => {
  it('shows a holder the entry and opens the screen from it', async () => {
    backend(['tvet.regulator_authority.version', 'tvet.regulator_authority.read']);
    open('/start');
    await waitFor(() => expect(entry().length).toBeGreaterThan(0));
    fireEvent.click(entry()[0]);
    expect(await screen.findByRole('heading', { name: HEADING })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Save regulator draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save accreditor draft' })).not.toBeInTheDocument();
  });

  it('reads only the sections the holder was given', async () => {
    backend(['tvet.accreditor_vocabulary.read']);
    open(PAGE);
    expect(
      await screen.findByText('Your school has not given you access to regulator authorities.')
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(state.get).toHaveBeenCalledWith(
        '/tvet/accreditor-vocabulary-versions',
        expect.anything()
      )
    );
  });

  it('shows no entry and keeps the screen shut without a grant', async () => {
    backend([]);
    open(PAGE);
    await waitFor(() =>
      expect(state.get.mock.calls.some(([url]) => url === '/me/capabilities')).toBe(true)
    );
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: HEADING })).not.toBeInTheDocument()
    );
    expect(entry()).toHaveLength(0);
    expect(state.get).not.toHaveBeenCalledWith(
      '/tvet/regulator-authority-versions',
      expect.anything()
    );
  });
});
