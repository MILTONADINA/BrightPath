/**
 * Brief b0101 AC4: the person holding only the stored grant reaches the page
 * from the menu and completes the act; a person without it sees no entry. Real
 * sidebar, route guards, capability projection and page; the signed-in user and
 * the transport are stubbed.
 *
 * The operation is pending and disabled, so no server answers its id today and
 * `emittable` drops it (FR-009.a). The stand-in below adds that one id on
 * purpose: this proves the portal half for the day a release names it, not that
 * any runtime admits it now (b0101 report, PROVISIONAL).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: null, school_id: null },
    roles: [], grantSchools: [], isLoading: false,
    hasRole: () => false, hasAnyRole: () => false,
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
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { ...api, interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } } },
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, run: () => Promise<unknown>) => run() }),
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import RedirectAllowlistPage from './RedirectAllowlistPage';

const HREF = '/platform-admin/redirect-allowlist';
const GRANT = 'platform.redirect_allowlist.draft.read';
const empty = { data: { data: [], has_more: false, next_cursor: null } };

function serves(grants: string[]) {
  const ids = new Set([...emittable(grants), ...grants.filter((id) => id === GRANT)]);
  api.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url.endsWith('/in-force')) return { data: { available: false, origins: [] } };
    return empty;
  });
}

const app = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<><AppSidebar /><Outlet /></>}>
              <Route path={HREF} element={<RBACRoute path={HREF}><RedirectAllowlistPage /></RBACRoute>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const entry = () => screen.queryAllByRole('link').find((a) => a.getAttribute('href') === HREF);

beforeEach(() => {
  __resetProjectionStoreForTests();
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('redirect allow-list from the platform menu', () => {
  it('is not an id any server answers yet', () => {
    expect(EMITTABLE_CAPABILITY_IDS.has(GRANT)).toBe(false);
  });

  it('takes the holder of the grant to the page, where the act completes', async () => {
    serves([GRANT]);
    app();
    await waitFor(() => expect(entry()).toBeDefined());
    fireEvent.click(entry() as HTMLElement);
    await userEvent.type(await screen.findByLabelText(/Allowed origins/), 'https://a.example.org');
    await userEvent.type(screen.getByLabelText(/Why this list changes/), 'first list');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Draft saved. It is not in force yet.')).toBeInTheDocument();
    expect(api.post.mock.calls[0][0]).toBe('/platform/redirect-allowlist/drafts');
  });

  it('offers no entry to a person without the grant', async () => {
    serves(['BP-OPS-SIGNAL-001']);
    app();
    await waitFor(() =>
      expect(screen.queryAllByRole('link').some((a) => a.getAttribute('href') === '/platform-admin/signals')).toBe(true),
    );
    expect(entry()).toBeUndefined();
  });
});
