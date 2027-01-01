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
import generated from '@/tests/support/capability-ids.generated.json';
import { EMITTABLE_CAPABILITY_IDS, NAMED_ONLY_CAPABILITY_IDS, emittable, pendingId } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { NAV_ALSO_ADMITS, NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { ROUTE_DECLARATIONS } from '@/components/navigation/capability-projection/teacherEntries';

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
 * Plan features (feature 36 J091) is the same: its operation is not registered.
 */
const NOT_IN_RELEASE_BUILD: readonly string[] = [
  // J168: disabled duty-rule operations. no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  '/platform-admin/duty-rules',
  '/admin/duty-rules',
  // J198, J202: governed retention, deny-only until a release names it (ledger BM-242).
  '/platform-admin/webhook-retention',
  '/platform-admin/job-retention',
  // J175: funds and the contribution link are not in the first-school profile.
  '/finance/funds',
  '/finance/contribution-links',
  // FR-031.a, BM-061: pending registration, not in a release (no completion receipt yet).
  '/finance/purchases', '/finance/suppliers',
  // J158/J159, BM-242: pending, no accepted review on file.
  '/tertiary/registration-rules',
  // J115/J165: pending school publication operations, not release screens.
  '/admin/core-subjects',
  '/admin/progression-policy',
  '/owner/billing',
  // J160: the authority rule capabilities' routes are on no release list (BM-242).
  '/tvet/authority-rules',
  '/owner/schools/topology',
  '/owner/settings/cancellation',
  '/university/course-catalogue',
  // BM-242 J103: structure duty is pending, not released. no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  '/university/academic-structure',
  // Feature 24 SV-8, SV-10: the school type pick is on no release list.
  '/owner/schools/institution-type',
  // P5-44: the country profile catalogue is on no release list.
  '/platform-admin/country-profiles',
  // Feature 24 SV-5: the school variant list is on no release list.
  '/settings/locale-policy/schema-variants',
  '/owner/settings/custom-domain',
  '/owner/settings/domain',
  '/owner/settings/lifecycle',
  '/platform-admin/plan-features',
  // J111: staging-only catalogue, never a release menu item.
  '/platform-admin/feature-catalogue',
  '/settings/billing/standing',
  // Operator claims and signals (J023-J027): no release requirement names them.
  '/platform-admin/tenant-claims',
  '/platform-admin/check-claims',
  '/platform-admin/record-budget',
  '/platform-admin/submit-locale',
  '/platform-admin/admit-locale',
  '/platform-admin/draft-inventory',
  '/platform-admin/approve-inventory',
  // Option groups (J081): their operations are on no release list.
  '/academic/options',
  '/academic/selections',
  '/platform-admin/cohort-members',
  '/platform-admin/cancellation-terms',
  // J076 (ledger BM-242): its operations are on pending requirements, on no release list.
  '/finance/payment-status',
  // J056 (ledger BM-242): its operation is on a pending requirement, on no release list.
  '/platform-admin/performance',
  // J082 (ledger BM-242): its operations are on pending requirements, on no release list.
  '/employment/current-transition',
  // Feature 33 (b0101): new security screens, on no release list.
  '/security/record-round',
  '/security/retention-policies',
  // Feature 09 FR-024.a: the communication screens are on no release list.
  '/communication/moderation',
  '/communication/emergency',
  // J011, J015: the research approval screens are on no release list.
  '/university/research/ethics',
  '/university/research/data-grants',
  // J012 to J014: the supervision and examination screens are on no release list.
  '/university/research/supervision',
  '/university/research/examination',
];

/**
 * Named-grant screens whose address is in a production build because a release
 * requirement lists the grant (b0101 screens-finance, PROVISIONAL).
 */
const NAMED_IN_BUILD: readonly string[] = ['/finance/payments'];

/** A `:param` binding is a page about one record: it is reached from a list, not a menu. */
const SCREENS = Object.entries(NAV_OPERATION_BINDINGS)
  .filter(([href]) => !href.includes('/:') && !(href in NO_ENTRY))
  .map(([href, id]) => ({ href, id }));

/** FR-010.a (BM-160): the ids pending registration, as the generated table names them. */
const PENDING_IDS: ReadonlySet<string> = new Set([
  ...Object.values(generated.pending_admissions).map((row) => row.id),
  // FR-009e: the approve duty of a named approver rests on a pending id too.
  ...Object.values(generated.approver_duties),
]);
const LISTED = SCREENS.filter(({ id }) => !PENDING_IDS.has(id) && !NAMED_ONLY_CAPABILITY_IDS.has(id));
const PENDING = SCREENS.filter(({ id }) => PENDING_IDS.has(id));
/** FR-009a: screens of a named grant. No release runtime answers one. */
const NAMED = SCREENS.filter(({ id }) => !PENDING_IDS.has(id) && NAMED_ONLY_CAPABILITY_IDS.has(id));

/** The addresses the menu of a build of this mode offers a holder of `ids`. */
function offered(
  ids: Set<string>,
  mode: string,
  bindings?: Record<string, string>,
  menu: readonly { href: string }[] = buildNavigationItems(() => true, mode),
) {
  return filterNavigation(
    menu,
    { status: 'ready', admitted: ids, fetchedAtMs: Date.now() },
    { mode, bindings },
  ).items.map((item) => item.href);
}

function signIn(href: string) {
  // A platform operator has no tenant; every other person works in one.
  state.tenant = href.startsWith('/platform-admin/') ? null : TENANT;
}

function serves(grants: string[]) {
  const ids = new Set([...emittable(grants), ...grants.filter((id) => NAMED_ONLY_CAPABILITY_IDS.has(id))]);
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

  it('J111 shows the catalogue only for a projected grant outside release', () => {
    const href = '/platform-admin/feature-catalogue';
    const held = emittable(['platform.feature_catalogue.list']);
    expect(offered(held, 'development')).toContain(href);
    expect(offered(new Set(), 'development')).not.toContain(href);
    expect(offered(held, 'production')).not.toContain(href);
  });

  it('keeps every listed entry in a production build', () => {
    expect(LISTED.length + PENDING.length + NAMED.length).toBe(SCREENS.length);
    // An address may demand its opener's requirement besides the screen's own (the route gate), so
    // the holder has both. Computed from the declarations. Ledger BM-207; supervisor ruling
    // 2026-12-23, owner confirms before main.
    const openers = Object.values(ROUTE_DECLARATIONS)
      .flatMap(({ opens, operations }) => opens.map((name) => operations[name]))
      .filter((requirement): requirement is string => typeof requirement === 'string');
    const admitted = emittable([...new Set([...LISTED.map(({ id }) => id), ...openers])]);
    const hrefs = offered(admitted, 'production');
    const released = LISTED.map(({ href }) => href).filter((href) => !NOT_IN_RELEASE_BUILD.includes(href));
    expect(hrefs).toEqual(expect.arrayContaining(released));
    for (const href of NOT_IN_RELEASE_BUILD) {
      expect(portalRouteInBuild(href, 'production')).toBe(false);
    }
  });

  it('offers no pending screen in a production build', () => {
    const hrefs = offered(emittable(PENDING.map(({ id }) => id)), 'production');
    for (const { href } of PENDING) expect(hrefs).not.toContain(href);
  });

  it('offers no named-grant screen in a production build', () => {
    const hrefs = offered(emittable(NAMED.map(({ id }) => id)), 'production');
    for (const { href } of NAMED.filter((row) => !NAMED_IN_BUILD.includes(row.href))) {
      expect(hrefs).not.toContain(href);
      expect(portalRouteInBuild(href, 'production')).toBe(false);
    }
  });

  // The portal cannot tell a pending id from a listed one: it sees an address
  // and the ids it was answered. A release build withholds an address that is
  // off the release list whatever id it is bound to (the listed-id control
  // below); that a restricted runtime answers no pending id at all is the
  // server's rule, proven in staging-route-admission.spec.ts.
  it.each([
    ['the pending hire id', pendingId('hire')],
    ['a listed id', 'BP-GRANT-ISSUE-001'],
  ])('withholds an address off the release list in a release build, bound to %s', (_which, id) => {
    const bindings = { ...NAV_OPERATION_BINDINGS, '/staff': id };
    const held = emittable([id]);
    const entry = [{ href: '/staff' }];
    expect(offered(held, 'development', bindings, entry)).toEqual(['/staff']);
    expect(offered(held, 'production', bindings, entry)).toEqual([]);
    expect(offered(new Set(), 'development', bindings, entry)).toEqual([]);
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
    serves([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id && ![NAV_ALSO_ADMITS[href] ?? []].flat().includes(held)));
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
