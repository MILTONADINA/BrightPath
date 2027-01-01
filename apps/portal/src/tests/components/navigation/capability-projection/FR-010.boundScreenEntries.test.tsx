/**
 * Feature 41 FR-010.a: a screen with a capability binding has an entry the bound
 * person can follow. The real root guard, route guard, sidebar, capability hook
 * and projection store; only the signed-in user and the transport are stubbed,
 * and the transport answers only ids the server can emit.
 */
import { fireEvent, render, screen } from '@testing-library/react';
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
    grantSchools: state.tenant ? ['00000000-0000-4000-8000-000000000002'] : [],
    getCurrentOrganizationId: () => (state.tenant ? '00000000-0000-4000-8000-000000000002' : null),
    isLoading: false,
    hasRole: (role: string) => state.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
    getCurrentTenantId: () => state.tenant,
    refreshUserData: async () => undefined,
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
vi.mock(import('@/lib/api/backend-api-client'), async importOriginal => {
  const client = await importOriginal();
  vi.spyOn(client.backendApi, 'get').mockImplementation(state.get);
  return client;
});

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import CohortVersionsPage from '@/pages/academic/versions/CohortVersionsPage';
import AdministratorInvitationPage from '@/pages/identity/AdministratorInvitationPage';
import IdentityInvitationsPage from '@/pages/identity/IdentityInvitationsPage';
import ProvisioningStatusPage from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPage';
import OperatorEvidence from '@/pages/platform/cohort-profiles/OperatorEvidence';
import PlatformSecurityPosture from '@/pages/platform/security-posture/PlatformSecurityPosture';
import { platformRoutes } from '@/routes/platform.routes';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { grantHomeRoute } from '@/components/navigation/capability-projection/grantRouting';
import { EMITTABLE_CAPABILITY_IDS, emittable, stagingFor } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const TENANT = '00000000-0000-4000-8000-000000000001';

interface Entry {
  href: string;
  label: string;
  /** The id NAV_OPERATION_BINDINGS binds to the screen. */
  id: string;
  heading: string;
  page: () => JSX.Element;
}

const INVITE_ADMINISTRATOR: Entry = {
  href: '/platform-admin/administrator-invitations', label: 'Administrator Invitations',
  id: 'identity.platform_administrator.invitation_issue', heading: 'Invite school administrator',
  page: () => <AdministratorInvitationPage />,
};
const PROVISIONING: Entry = {
  href: '/platform-admin/tenants/provisioning', label: 'Tenant Provisioning',
  id: 'BP-TENANT-PROVISION-001', heading: 'Provisioning status', page: () => <ProvisioningStatusPage />,
};
const STAFF_INVITATIONS: Entry = {
  href: '/identity/invitations', label: 'Staff Invitations',
  id: 'BP-INVITATION-ISSUE-001', heading: 'Invite staff', page: () => <IdentityInvitationsPage />,
};
const COHORTS: Entry = {
  href: '/academic/cohort-versions', label: 'Classes and Cohorts',
  id: 'BP-ACADEMIC-COHORT-001', heading: 'Classes and cohorts', page: () => <CohortVersionsPage />,
};
const ENTRIES = [INVITE_ADMINISTRATOR, PROVISIONING, STAFF_INVITATIONS, COHORTS];
// operator claims and signals
const evidenceEntries: Entry[] = [
  ['tenant-claims', 'Tenant claims', 'profile.claims.tenant_read'],
  ['check-claims', 'Check claims', 'profile.claims.check'],
  ['record-budget', 'Record budget', 'profile.budget.record'],
  ['submit-locale', 'Submit locale', 'profile.locale.evidence_submit'],
  ['admit-locale', 'Admit locale', 'profile.locale.admit'],
  ['draft-inventory', 'Draft inventory', 'ops.signal_inventory.draft'],
  ['approve-inventory', 'Approve inventory', 'ops.signal_inventory.approve'],
].map(([path, label, id]) => ({ href: '/platform-admin/' + path, label, id, heading: label, page: () => <OperatorEvidence /> }));

/** The grants the two bootstrap-created people hold (first-school-role.catalogue.ts). */
/** What the staging projection answers a bootstrap operator. */
const OPERATOR_GRANTS = [...stagingFor('platform_operator')];
const ADMINISTRATOR_GRANTS = [
  'BP-INVITATION-ISSUE-001', 'BP-INVITATION-REVOKE-001', 'BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001',
  'BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001', 'BP-ASSESSMENT-POLICY-001',
];

function serves(grants: string[]) {
  const ids = emittable(grants);
  // A grant the server cannot emit would make a test pass for nobody.
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    return { data: { data: [], items: [], next_cursor: null } };
  });
}

function Shell() {
  return (<><AppSidebar /><Outlet /></>);
}

function open(start: string, extra: Entry[] = []) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              {!extra.some((entry) => entry.href === start) && (
                <Route path={start} element={<RBACRoute path={start}><p>start page</p></RBACRoute>} />
              )}
              {[...ENTRIES, ...evidenceEntries, ...extra].map((entry) => (
                <Route key={entry.href} path={entry.href}
                  element={<RBACRoute path={entry.href}>{entry.page()}</RBACRoute>} />
              ))}
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const link = (entry: Entry) => screen.queryByRole('link', { name: entry.label });
const follow = async (entry: Entry) => {
  fireEvent.click(await screen.findByRole('link', { name: entry.label }));
  expect(await screen.findByRole('heading', { level: 1, name: entry.heading })).toBeInTheDocument();
};
const menu = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter><AppSidebar /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.tenant = null;
  state.get.mockReset();
});

describe('FR-010.a a bootstrap-provisioned operator, with no role label', () => {
  it('AC1 follows each operator evidence link with a stored grant and no role label', async () => {
    serves(OPERATOR_GRANTS);
    open('/platform-admin/signals');
    for (const entry of evidenceEntries) {
      expect(platformRoutes.filter(route => route.path === entry.href)).toHaveLength(1);
      await follow(entry);
    }
  }, 15000);

  it('AC1 a role label cannot replace a stored operator grant', async () => {
    state.roles = [{ role: 'platform_admin' }];
    serves([PROVISIONING.id]);
    menu();
    await screen.findByRole('link', { name: PROVISIONING.label });
    for (const entry of evidenceEntries) expect(link(entry)).not.toBeInTheDocument();
  });

  it('follows the menu to administrator invitations and to tenant provisioning', async () => {
    serves(OPERATOR_GRANTS);
    open('/platform-admin/signals');
    await follow(INVITE_ADMINISTRATOR);
    await follow(PROVISIONING);
    expect(link(STAFF_INVITATIONS)).not.toBeInTheDocument();
    expect(link(COHORTS)).not.toBeInTheDocument();
  });
});

describe('FR-010.a a school administrator who holds grants and no role label', () => {
  it('follows the menu to staff invitations and to classes and cohorts', async () => {
    state.tenant = TENANT;
    serves(ADMINISTRATOR_GRANTS);
    open('/academic/assessment-policies');
    await follow(STAFF_INVITATIONS);
    await follow(COHORTS);
    expect(link(INVITE_ADMINISTRATOR)).not.toBeInTheDocument();
    expect(link(PROVISIONING)).not.toBeInTheDocument();
  });
});

describe('FR-010.a each entry is shown exactly when its binding admits the person', () => {
  it.each(ENTRIES)('$label is the only one of the four for a person who holds only $id', async (entry) => {
    state.tenant = TENANT;
    serves([entry.id]);
    menu();
    expect(await screen.findByRole('link', { name: entry.label })).toHaveAttribute('href', entry.href);
    for (const other of ENTRIES.filter((e) => e !== entry)) expect(link(other)).not.toBeInTheDocument();
  });

  it.each(ENTRIES)('$label is absent for a person who holds everything but $id', async (entry) => {
    state.tenant = TENANT;
    serves([...EMITTABLE_CAPABILITY_IDS].filter((id) => id !== entry.id));
    menu();
    for (const other of ENTRIES.filter((e) => e !== entry)) {
      expect(await screen.findByRole('link', { name: other.label })).toBeInTheDocument();
    }
    expect(link(entry)).not.toBeInTheDocument();
  });

  it.each(['platform_admin', 'school_admin', 'teacher'])(
    'the %s label with no binding grant shows none of the four',
    async (role) => {
      state.tenant = TENANT;
      state.roles = [{ role }];
      serves(['BP-GRANT-ISSUE-001']);
      menu();
      // The projection has answered once any admitted entry or the empty notice is shown.
      await screen.findByRole('navigation');
      await vi.waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
      await new Promise((done) => setTimeout(done, 50));
      for (const entry of ENTRIES) expect(link(entry)).not.toBeInTheDocument();
    },
  );

  it('an unrelated label does not hide an entry the grant admits', async () => {
    state.tenant = TENANT;
    state.roles = [{ role: 'teacher' }];
    serves([COHORTS.id]);
    menu();
    expect(await screen.findByRole('link', { name: COHORTS.label })).toBeInTheDocument();
  });

  it('keeps all four in a production build', () => {
    const hrefs = buildNavigationItems(() => true, 'production').map((item) => item.href);
    expect(hrefs).toEqual(expect.arrayContaining(ENTRIES.map((entry) => entry.href)));
  });
});

describe('feature 80 FR-023.c a person who holds only a release evidence duty', () => {
  const EVIDENCE: Entry = {
    href: '/platform-admin/release-evidence', label: 'Release evidence',
    id: 'security.release_evidence.read', heading: 'Release evidence', page: () => <PlatformSecurityPosture />,
  };

  it('follows the menu to the evidence, with no role label and no key capability', async () => {
    serves([EVIDENCE.id]);
    const answer = state.get.getMockImplementation()!;
    state.get.mockImplementation(async (url: string) => {
      if (url === '/security/keys')
        throw { response: { status: 403, headers: {}, data: { error: { code: 'SECURITY.CAPABILITY.DENIED' } } } };
      if (url === '/security/release-evidence')
        throw { response: { status: 503, headers: {}, data: { error: { code: 'SECURITY.EVIDENCE.MISSING' } } } };
      return answer(url);
    });
    expect(platformRoutes.filter(route => route.path === EVIDENCE.href)).toHaveLength(1);
    // Only this grant, so the screen is also where the person lands.
    open(EVIDENCE.href, [EVIDENCE]);
    await follow(EVIDENCE);
    expect(await screen.findByRole('heading', { level: 2, name: 'Evidence records' })).toBeInTheDocument();
  }, 15000);

  it('lands a holder of the duty alone on the screen', () => {
    const projection = { status: 'ready', admitted: new Set([EVIDENCE.id]), fetchedAtMs: Date.now() };
    expect(grantHomeRoute(projection as unknown as CapabilityProjection)).toBe(EVIDENCE.href);
  });

  it('offers no entry to a role label', async () => {
    state.roles = [{ role: 'super_admin' }];
    serves([PROVISIONING.id]);
    menu();
    await screen.findByRole('link', { name: PROVISIONING.label });
    expect(link(EVIDENCE)).not.toBeInTheDocument();
  });
});
