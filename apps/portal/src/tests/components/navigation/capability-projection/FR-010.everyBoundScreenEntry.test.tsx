/**
 * Feature 41 FR-010.a: every screen with a capability binding has a menu entry
 * the person holding only that capability can follow. The table is the real
 * binding registry, so a new binding with no entry fails here. The real root
 * guard, route guard, sidebar, capability hook and projection store; only the
 * signed-in user and the transport are stubbed, and the transport answers only
 * ids the server can emit. Destination pages are stand-ins: the route table and
 * release list are tested with the routes themselves.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  roles: [] as { role: string }[],
  tenant: null as string | null,
  get: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: state.tenant, school_id: null },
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
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { NAV_ALSO_ADMITS, NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';

const TENANT = '00000000-0000-4000-8000-000000000001';

/** Bound screens that deliberately have no menu entry of their own. */
const NO_ENTRY: Record<string, string> = {
  '/students/roster-batch': 'reached from the button on the Students page',
  '/principal/reports/projections': 'no page exists at this address, only one per named projection',
};

/**
 * Bound screens that are not in a production build: no release requirement names
 * a tenant owner capability (feature 41 FR-009d/e), so the release runtime refuses
 * their routes. Enabling one fails the check below and takes it off this list.
 */
const NOT_IN_RELEASE_BUILD: readonly string[] = ['/owner/schools/topology', '/owner/settings/domain',
  // P8-61: practice sign-up only; no release requirement admits the offer read.
  '/school-plan',
  // P8-60: no release requirement admits the price list screen.
  '/platform-admin/price-list'];

/** A `:param` binding is a page about one record: it is reached from a list, not a menu. */
const SCREENS = Object.entries(NAV_OPERATION_BINDINGS)
  .filter(([href]) => !href.includes('/:') && !(href in NO_ENTRY))
  .map(([href, id]) => ({ href, id }));

function signIn(href: string) {
  // A platform operator has no tenant; every other person works in one.
  state.tenant = href.startsWith('/platform-admin/') ? null : TENANT;
}

function serves(grants: string[]) {
  const ids = emittable(grants);
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) => {
    if (url !== '/me/capabilities') throw new Error(`unexpected ${url}`);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
}

function Shell() {
  return (<><AppSidebar /><Outlet /></>);
}

function app() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              {SCREENS.map(({ href }) => (
                <Route key={href} path={href} element={<RBACRoute path={href}><p>{`page ${href}`}</p></RBACRoute>} />
              ))}
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The addresses the rendered sidebar links to. */
const linked = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.get.mockReset();
});

describe('FR-010.a every bound screen is offered to the person who holds its capability', () => {
  it('has a table of screens to check', () => {
    expect(SCREENS.length).toBeGreaterThan(20);
    for (const href of Object.keys(NO_ENTRY)) expect(Object.keys(NAV_OPERATION_BINDINGS)).toContain(href);
  });

  it('keeps every entry in a production build', () => {
    const admitted = emittable(SCREENS.map(({ id }) => id));
    const { items } = filterNavigation(
      buildNavigationItems(() => true, 'production'),
      { status: 'ready', admitted, fetchedAtMs: Date.now() },
      { mode: 'production' },
    );
    const released = SCREENS.map(({ href }) => href).filter((href) => !NOT_IN_RELEASE_BUILD.includes(href));
    expect(items.map((item) => item.href)).toEqual(expect.arrayContaining(released));
    for (const href of NOT_IN_RELEASE_BUILD) {
      expect(portalRouteInBuild(href, 'production')).toBe(false);
    }
  });

  it.each(SCREENS)('$href: a person holding only $id sees the entry and follows it', async ({ href, id }) => {
    signIn(href);
    serves([id]);
    app();
    await waitFor(() => expect(linked()).toContain(href));
    const anchor = screen.getAllByRole('link').find((candidate) => candidate.getAttribute('href') === href);
    fireEvent.click(anchor as HTMLElement);
    expect(await screen.findByText(`page ${href}`)).toBeInTheDocument();
  });

  it.each(SCREENS)('$href: a person holding everything but $id does not see the entry', async ({ href, id }) => {
    signIn(href);
    serves([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id && held !== NAV_ALSO_ADMITS[href]));
    app();
    await waitFor(() => expect(linked().length).toBeGreaterThan(5));
    expect(linked()).not.toContain(href);
  });

  it('shows a person with an unrelated grant and a school label nothing but that grant', async () => {
    state.tenant = TENANT;
    state.roles = [{ role: 'school_admin' }];
    serves(['BP-GRANT-REVOKE-001']);
    app();
    await waitFor(() => expect(linked()).toContain('/admin/role-grants'));
    expect(linked()).toEqual(['/admin/role-grants']);
  });
});
