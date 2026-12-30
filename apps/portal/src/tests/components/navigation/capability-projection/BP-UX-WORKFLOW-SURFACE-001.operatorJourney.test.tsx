/**
 * INV-AUTHZ-343: a platform operator has no tenant and, from the CLI bootstrap,
 * no role label. The real root guard, route guard, capability hook and
 * projection store; only the signed-in user and the transport are stubbed.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  roles: [] as { role: string }[],
  onboardingRedirect: null as string | null,
  get: vi.fn(),
}));
const auth = vi.hoisted(() => ({
  user: { id: 'operator-1' },
  profile: { id: 'operator-1', tenant_id: null } as { id: string; tenant_id?: string | null },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    ...auth, roles: state.roles, isLoading: false,
    hasRole: (role: string) => state.roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(),
    shouldRedirect: state.onboardingRedirect !== null, redirectPath: state.onboardingRedirect,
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
import AdministratorInvitationPage from '@/pages/identity/AdministratorInvitationPage';
import PlatformTenantLifecyclePage from '@/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { grantHomeRoute } from '@/components/navigation/capability-projection/grantRouting';
import { emittable } from '@/tests/support/capability-stand-in';

const SIGNALS = '/platform-admin/signals';

const projection = (ids: string[]) => ({
  data: {
    release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
    items: [...emittable(ids)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  },
});
function admits(ids: string[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') return projection(ids);
    throw new Error(`unexpected ${url}`);
  });
}

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path={path} element={<RBACRoute path={path}><p>operator page</p></RBACRoute>} />
          </Route>
          <Route path="/setup-required" element={<p>setup required</p>} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.onboardingRedirect = null;
  state.get.mockReset();
});

describe('INV-AUTHZ-343 a tenant-less operator passes the root guard by grant', () => {
  it('opens an operator page its live grant admits, with no role label', async () => {
    admits(['BP-OPS-SIGNAL-001']);
    open(SIGNALS);
    expect(await screen.findByText('operator page')).toBeInTheDocument();
    expect(screen.queryByText('setup required')).not.toBeInTheDocument();
  });

  it('is not sent to onboarding from that page', async () => {
    state.onboardingRedirect = '/onboarding/school-admin';
    admits(['BP-OPS-SIGNAL-001']);
    open(SIGNALS);
    expect(await screen.findByText('operator page')).toBeInTheDocument();
  });

  it.each([
    ['an empty projection', () => admits([])],
    ['a failed projection read', () => state.get.mockRejectedValue(new Error('down'))],
    ['a projection that admits only another page', () => admits(['BP-TENANT-PROVISION-001'])],
  ])('still goes to setup with %s', async (_name, arrange) => {
    arrange();
    open(SIGNALS);
    expect(await screen.findByText('setup required')).toBeInTheDocument();
    expect(screen.queryByText('operator page')).not.toBeInTheDocument();
  });

  it('decides nothing while the projection is being read', async () => {
    state.get.mockReturnValue(new Promise(() => undefined));
    open(SIGNALS);
    await waitFor(() => expect(state.get).toHaveBeenCalled());
    expect(screen.queryByText('operator page')).not.toBeInTheDocument();
    expect(screen.queryByText('setup required')).not.toBeInTheDocument();
  });

  it('does not pass a school page its grant also admits', async () => {
    admits(['BP-GRANT-REVOKE-001']);
    open('/admin/role-grants');
    expect(await screen.findByText('setup required')).toBeInTheDocument();
  });
});

const INVITE = '/platform-admin/administrator-invitations';
const LIFECYCLE = '/platform-admin/tenants/:id/lifecycle';
const TENANT = '00000000-0000-4000-8000-000000000001';
const OPERATION = 'identity.platform_administrator.invitation_issue';
const INVITE_LINK = 'Invite school administrator';

/** The two real operator screens behind the real guards. */
function openScreens(path: string) {
  const guarded = (route: string, page: JSX.Element) => (
    <Route path={route} element={<RBACRoute path={route}>{page}</RBACRoute>} />
  );
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            {guarded(INVITE, <AdministratorInvitationPage />)}
            {guarded(LIFECYCLE, <PlatformTenantLifecyclePage />)}
          </Route>
          <Route path="/setup-required" element={<p>setup required</p>} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
function serves(ids: string[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') return projection(ids);
    if (url === `/platform/tenants/${TENANT}/activation-subject`) return { data: { id: TENANT, name: 'Amani School' } };
    if (url === `/platform/tenants/${TENANT}/lifecycle`) return { data: { items: [], next_cursor: null } };
    throw new Error(`unexpected ${url}`);
  });
}
const lifecyclePath = LIFECYCLE.replace(':id', TENANT);
const inviteForm = () => screen.queryByRole('button', { name: 'Invite administrator' });

describe('INV-AUTHZ-343 the first-administrator invitation page', () => {
  beforeEach(() => { auth.profile.tenant_id = null; });

  // The lifecycle page holds a tenant id and no school id, so a link from it could not
  // fill the invitation form. The way in is the provisioning result (FR-010.b).
  it('a grant-only operator who may invite is offered no invite link on the lifecycle page, which holds no school id', async () => {
    serves(['BP-SAAS-ACTIVATE-001', OPERATION]);
    openScreens(lifecyclePath);
    expect(await screen.findByRole('button', { name: 'Activate terms' })).toBeInTheDocument();
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByRole('link', { name: INVITE_LINK })).not.toBeInTheDocument();
  });

  it('a labelled operator with a live grant opens a direct link from a cold store', async () => {
    state.roles = [{ role: 'platform_admin' }];
    // The projection answers after every other guard read, as a real request can.
    state.get.mockImplementation(async () => {
      await new Promise((done) => setTimeout(done, 100));
      return projection([OPERATION]);
    });
    openScreens(INVITE);
    expect(await screen.findByRole('button', { name: 'Invite administrator' })).toBeInTheDocument();
    expect(screen.queryByText('elsewhere')).not.toBeInTheDocument();
  });

  it.each([
    ['absent', undefined],
    ['empty', ''],
  ])('a labelled operator whose profile tenant is %s is read the same way as by the root guard', async (_name, tenant) => {
    auth.profile.tenant_id = tenant;
    state.roles = [{ role: 'platform_admin' }];
    serves([OPERATION]);
    openScreens(INVITE);
    expect(await screen.findByRole('button', { name: 'Invite administrator' })).toBeInTheDocument();
  });

  it('the platform_admin label with no live grant does not open the page', async () => {
    state.roles = [{ role: 'platform_admin' }];
    serves([]);
    openScreens(INVITE);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(inviteForm()).not.toBeInTheDocument();
  });

  it('the platform_admin label with no live grant sees no invite link on the lifecycle page', async () => {
    state.roles = [{ role: 'platform_admin' }];
    serves([]);
    openScreens(lifecyclePath);
    expect(await screen.findByRole('button', { name: 'Activate terms' })).toBeInTheDocument();
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    expect(screen.queryByRole('link', { name: INVITE_LINK })).not.toBeInTheDocument();
  });

  it.each([
    ['with a tenant and a role', 'school-tenant', [{ role: 'school_admin' }]],
    ['with a tenant and no role', 'school-tenant', []],
  ])('a school administrator holding BP-INVITATION-ISSUE-001 %s does not open the page', async (_name, tenant, roles) => {
    auth.profile.tenant_id = tenant;
    state.roles = roles;
    serves(['BP-INVITATION-ISSUE-001']);
    openScreens(INVITE);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(inviteForm()).not.toBeInTheDocument();
  });

  it('mounts neither the page nor a redirect while admission is unknown', async () => {
    state.roles = [{ role: 'platform_admin' }];
    state.get.mockReturnValue(new Promise(() => undefined));
    openScreens(INVITE);
    await waitFor(() => expect(state.get).toHaveBeenCalled());
    expect(inviteForm()).not.toBeInTheDocument();
    expect(screen.queryByText('elsewhere')).not.toBeInTheDocument();
    expect(screen.queryByText('setup required')).not.toBeInTheDocument();
  });

  it('is the home only of an operator admitted nothing bound before it', () => {
    const ready = (ids: string[]) => ({ status: 'ready' as const, admitted: emittable(ids), fetchedAtMs: 10 });
    expect(grantHomeRoute(ready([OPERATION]), undefined, 10)).toBe(INVITE);
    expect(grantHomeRoute(ready(['BP-TENANT-PROVISION-001', OPERATION]), undefined, 10))
      .toBe('/platform-admin/tenants/provisioning');
    // The binding that was last before this one is still preferred to it.
    expect(grantHomeRoute(ready(['BP-GRADE-DRAFT-001', OPERATION]), undefined, 10)).toBe('/grades/class-entry');
  });
});
