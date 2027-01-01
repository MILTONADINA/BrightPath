/**
 * FR-073 (feature 30): a school administrator names and withdraws the school's approvers on the School access screen.
 * The administrator here holds a live school grant only (no legacy role), reaches the screen from the menu, and types
 * no identifier. Only the backend client, the session and the capability projection are stood in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, Link, MemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { GuardianReviewsMenuItem } from '@/components/layout/GuardianReviewsMenuItem';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { backendApi as sharedBackend } from '@/lib/api/backendApi';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import { setCsrfProof } from '@/lib/web-session/csrf-proof';
import { axe } from '@/tests/a11y/axe-helper';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { useRoleNavigation } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { createRBACRoute } from '@/routes/route-builders';
import RoleGrantsPage from '@/pages/admin/role-grants/RoleGrantsPage';
import { emittable } from '@/tests/support/capability-stand-in';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const ADMIN = '22222222-2222-4222-8222-222222222222';
const PERSON = '33333333-3333-4333-8333-333333333333';
const NOMINATION = '44444444-4444-4444-8444-444444444444';
const APPROVERS = `/access/schools/${SCHOOL}/approvers`;
// The school's own staff list; the tenant-wide candidate list is never asked by this panel.
const PEOPLE = `/access/schools/${SCHOOL}/capabilities/people`;
const FAMILIES = ['security.round_assignments', 'FINANCE_SUPPLIER'];

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  fetch: vi.fn(),
  admitted: [] as string[],
  items: [] as Array<Record<string, unknown>>,
  families: [] as string[],
  ownRole: 'school_administrator',
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
const auth = {
  user: { id: '22222222-2222-4222-8222-222222222222', email: 'admin@school.test' },
  roles: [] as Array<{ role: string }>,
  profile: { id: '22222222-2222-4222-8222-222222222222', tenant_id: 'tenant', onboarding_complete: true },
  hasRole: () => false,
  hasAnyRole: () => false,
  isLoading: false,
  // An invited administrator's profile names no school: the page reads it from their own grants.
  getCurrentOrganizationId: () => null,
  grantSchools: [] as string[],
  getCurrentTenantId: () => 'tenant',
  signOut: vi.fn(),
  refreshUserData: vi.fn(),
};
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(mocks.admitted) }),
}));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => true, subscription: null }),
}));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: vi.fn(async () => ({ verifyGrades: false })) }));

function Menu() {
  const { navigationItems } = useRoleNavigation();
  return (
    <>
      <nav>
        {navigationItems.map((item) => (
          <Link key={item.href} to={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </>
  );
}

function mount(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <Menu />,
        children: [
          { path: '/', element: <p>Start</p> },
          { path: '/admin/role-grants', element: createRBACRoute('/admin/role-grants', RoleGrantsPage) },
        ],
      },
    ],
    { initialEntries: [path] }
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StepUpProvider>
        <RouterProvider router={router} />
      </StepUpProvider>
    </QueryClientProvider>
  );
}

/** The administrator's own live school grant: the only authority they hold. */
const OWN_GRANT = {
  id: '55555555-5555-4555-8555-555555555555',
  principal_id: ADMIN,
  principal_display_name: 'Head Administrator',
  school_id: SCHOOL,
  role: 'school_administrator',
  operations: [],
  granted_by: { id: PERSON, display_name: 'Platform Operator' },
  granted_at: '2026-11-19T08:00:00.000Z',
  effective_from: '2026-11-19T08:00:00.000Z',
  effective_to: null,
  state: 'ACTIVE',
  revoked_at: null,
  revocation_reason: null,
};

const nomination = (over: Record<string, unknown> = {}) => ({
  id: NOMINATION,
  family: 'security.round_assignments',
  person_id: PERSON,
  person_name: 'Pat Nominee',
  named_by: ADMIN,
  effective_from: '2026-12-01T08:00:00.000Z',
  effective_to: '2027-12-01T08:00:00.000Z',
  state: 'ACTIVE',
  withdrawn_at: null,
  withdrawal_reason: null,
  supersedes_id: null,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  // A queued one-time answer survives clearAllMocks and would reach the next case.
  mocks.post.mockReset();
  mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
  mocks.items = [];
  mocks.families = FAMILIES;
  mocks.ownRole = 'school_administrator';
  auth.grantSchools = [];
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  vi.stubGlobal('fetch', mocks.fetch);
  setCsrfProof('a'.repeat(43));
  mocks.fetch.mockImplementation(
    async (url: string) =>
      new Response(
        JSON.stringify(
          url.endsWith('/mfa/factors')
            ? [{ factor_ref: '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d' }]
            : isStatusUrl(url)
              ? statusBodyOf(
                  { userId: ADMIN, tenantId: null, role: 'school_admin', mustChangePassword: false },
                  'b'.repeat(43)
                )
              : { purpose: 'ROLE_GRANT', expires_at: '2026-12-23T23:00:00Z' }
        ),
        { status: 200 }
      )
  );
  mocks.get.mockImplementation(async (url: string) => {
    if (url === APPROVERS) {
      return { data: { pagination: 'LIVE_KEYSET', families: mocks.families, items: mocks.items, next_cursor: null } };
    }
    if (url === PEOPLE) {
      return {
        data: {
          pagination: 'LIVE_KEYSET',
          items: [
            { id: ADMIN, display_name: 'Head Administrator' },
            { id: PERSON, display_name: 'Pat Nominee' },
          ],
          next_cursor: null,
        },
      };
    }
    return {
      data: { data: [{ ...OWN_GRANT, role: mocks.ownRole }], meta: { total: 1, page: 1, limit: 100, hasMore: false } },
    };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function openApprovers() {
  fireEvent.click(await screen.findByRole('tab', { name: 'Approvers' }));
}
async function familyRow(label: string) {
  return (await screen.findByRole('heading', { name: label })).closest('li') as HTMLElement;
}

describe('the school approvers panel', () => {
  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a grant-only administrator opens School access from the menu, names an approver and withdraws them, typing no id', async () => {
    mocks.post.mockRejectedValueOnce({ response: { data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } } });
    mocks.post.mockImplementationOnce(async () => {
      mocks.items = [nomination()];
      return { data: mocks.items[0] };
    });
    mocks.post.mockImplementationOnce(async () => {
      mocks.items = [nomination({ state: 'WITHDRAWN', withdrawal_reason: 'Left the school' })];
      return { data: mocks.items[0] };
    });
    mount('/');
    fireEvent.click(await screen.findByRole('link', { name: 'School access' }));
    // The tab bar beside the existing access view, then the panel, carry no detectable accessibility violation.
    await screen.findByRole('tab', { name: 'Approvers' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
    expect((await axe(document.body)).violations).toEqual([]);
    await openApprovers();
    await screen.findByRole('heading', { name: 'Finance supplier' });
    expect((await axe(document.body)).violations).toEqual([]);

    // Every family the server lists is shown; one with nobody named says so.
    expect(within(await familyRow('Security · round assignments')).getByText('Nobody is named')).toBeInTheDocument();
    expect(within(await familyRow('Finance supplier')).getByText('Nobody is named')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Name an approver for Security · round assignments' }));
    const dialog = await screen.findByRole('dialog', { name: /Name an approver/ });
    const person = await within(dialog).findByLabelText(/^Person/);
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Pat Nominee' })).toBeInTheDocument());
    expect(within(dialog).queryByRole('option', { name: 'Head Administrator' })).toBeNull();
    expect(mocks.get).toHaveBeenCalledWith(PEOPLE, expect.anything());
    expect(within(dialog).queryByLabelText(/\bid\b/i)).toBeNull();
    expect((await axe(dialog)).violations).toEqual([]);
    fireEvent.change(person, { target: { value: PERSON } });
    fireEvent.change(within(dialog).getByLabelText(/^Until/), { target: { value: '2027-12-01' } });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Board appointment' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Name approver' }));

    // The role-grant step-up, then the same request again.
    fireEvent.change(await screen.findByLabelText(/Current password/), { target: { value: 'ceremony-only' } });
    fireEvent.change(document.querySelector('#step-up-code') as Element, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    const [url, body, config] = mocks.post.mock.calls[1];
    expect(url).toBe(APPROVERS);
    expect(body).toEqual({
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      family: 'security.round_assignments',
      person_id: PERSON,
      effective_to: new Date('2027-12-01T23:59:59').toISOString(),
      reason: 'Board appointment',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(mocks.post.mock.calls[0][1]).toEqual(body);

    const row = await familyRow('Security · round assignments');
    expect(await within(row).findByText(/^Pat Nominee, until /)).toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: 'Withdraw Pat Nominee' }));
    const withdrawal = await screen.findByRole('dialog', { name: /Withdraw Pat Nominee/ });
    fireEvent.change(within(withdrawal).getByLabelText(/^Reason/), { target: { value: 'Left the school' } });
    fireEvent.click(within(withdrawal).getByRole('button', { name: 'Withdraw approver' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(3));
    expect(mocks.post.mock.calls[2][0]).toBe(`${APPROVERS}/${NOMINATION}/withdrawals`);
    expect(mocks.post.mock.calls[2][1]).toEqual({
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      family: 'security.round_assignments',
      reason: 'Left the school',
    });
    await waitFor(async () =>
      expect(
        within(await familyRow('Security · round assignments')).getByText('Nobody is named')
      ).toBeInTheDocument()
    );
  });

  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a nominee the server reports as not active is shown as such and can be withdrawn', async () => {
    mocks.items = [nomination({ state: 'NOT_ACTIVE' })];
    mount('/admin/role-grants');
    await openApprovers();
    const row = await familyRow('Security · round assignments');
    expect(within(row).getByText('Not active')).toBeInTheDocument();
    expect(within(row).queryByText('Nobody is named')).toBeNull();
    expect(within(row).getByRole('button', { name: 'Withdraw Pat Nominee' })).toBeEnabled();
    expect((await axe(document.body)).violations).toEqual([]);
  });

  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): the families come from the server list, whatever it holds', async () => {
    mocks.families = ['boarding.welfare_assignments'];
    mount('/admin/role-grants');
    await openApprovers();
    expect(await screen.findByRole('heading', { name: 'Boarding · welfare assignments' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Security · round assignments' })).toBeNull();
  });

  it('FR-022 (feature 60): the conduct families are named on this panel, no screen of their own', async () => {
    mocks.families = ['conduct.purpose_grants', 'conduct.safety_appointments', 'conduct.retention_appointments'];
    mocks.post.mockResolvedValueOnce({ data: nomination({ family: 'conduct.purpose_grants' }) });
    mount('/admin/role-grants');
    await openApprovers();
    await familyRow('Conduct · safety appointments');
    await familyRow('Conduct · retention appointments');
    fireEvent.click(screen.getByRole('button', { name: 'Name an approver for Conduct · purpose grants' }));
    const dialog = await screen.findByRole('dialog', { name: /Name an approver/ });
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Pat Nominee' })).toBeInTheDocument());
    fireEvent.change(within(dialog).getByLabelText(/^Person/), { target: { value: PERSON } });
    fireEvent.change(within(dialog).getByLabelText(/^Until/), { target: { value: '2027-12-01' } });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Board appointment' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Name approver' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(mocks.post.mock.calls[0][1]).toMatchObject({ family: 'conduct.purpose_grants', person_id: PERSON });
  });

  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a person who is not a school administrator does not see the tab', async () => {
    // Admitted to revoke only: the administrator's own grant has loaded (its sibling tab shows), yet no Approvers tab.
    mocks.admitted = ['BP-GRANT-REVOKE-001'];
    mount('/admin/role-grants');
    expect(await screen.findByRole('tab', { name: 'Named permissions' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Approvers' })).toBeNull();
    cleanup();
    // Admitted to issue, but the live grant is not a school administrator's: the server admits nobody else.
    mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
    mocks.ownRole = 'teacher';
    mount('/admin/role-grants');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Grant access' })).toBeEnabled());
    expect(screen.queryByRole('tab', { name: 'Approvers' })).toBeNull();
    cleanup();
    mocks.admitted = ['BP-ATTENDANCE-CAPTURE-001'];
    mount('/');
    expect(await screen.findByText('Start')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'School access' })).toBeNull();
    expect(mocks.get).not.toHaveBeenCalledWith(APPROVERS, expect.anything());
  });

  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a release build does not show the tab', async () => {
    vi.stubEnv('MODE', 'production');
    mount('/admin/role-grants');
    expect(await screen.findByRole('tab', { name: 'Named permissions' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Approvers' })).toBeNull();
  });

  it('FR-073 (BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001): a refused list and a refused naming show their reason and code', async () => {
    const refusal = (code: string) => ({ response: { status: 403, data: { code } } });
    const answer = mocks.get.getMockImplementation() as (url: string) => Promise<unknown>;
    mocks.get.mockImplementation(async (url: string) => {
      if (url === APPROVERS) throw refusal('APPROVER_ISSUER_REQUIRED');
      return answer(url);
    });
    mount('/admin/role-grants');
    await openApprovers();
    expect(await screen.findByText(/APPROVER_ISSUER_REQUIRED/)).toHaveTextContent(
      'Only a current school administrator of this school'
    );
    cleanup();

    mocks.get.mockImplementation(answer);
    mocks.post.mockRejectedValueOnce(refusal('APPROVER_PERSON_NOT_IN_SCHOOL'));
    mount('/admin/role-grants');
    await openApprovers();
    fireEvent.click(await screen.findByRole('button', { name: 'Name an approver for Finance supplier' }));
    const dialog = await screen.findByRole('dialog', { name: /Name an approver/ });
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Pat Nominee' })).toBeInTheDocument());
    fireEvent.change(within(dialog).getByLabelText(/^Person/), { target: { value: PERSON } });
    fireEvent.change(within(dialog).getByLabelText(/^Until/), { target: { value: '2027-12-01' } });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Board appointment' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Name approver' }));
    expect(await screen.findByText(/APPROVER_PERSON_NOT_IN_SCHOOL/)).toHaveTextContent(
      'not a member of this school'
    );
  });

  it('FR-073, feature 21 P3-34: an administrator names the guardian reviewer here, and that person then sees the review entry', async () => {
    mocks.families = ['guardian_review'];
    mocks.post.mockImplementationOnce(async () => {
      mocks.items = [nomination({ family: 'guardian_review' })];
      return { data: mocks.items[0] };
    });
    mount('/admin/role-grants');
    await openApprovers();
    fireEvent.click(await screen.findByRole('button', { name: 'Name an approver for Guardian review' }));
    const dialog = await screen.findByRole('dialog', { name: /Name an approver/ });
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Pat Nominee' })).toBeInTheDocument());
    fireEvent.change(within(dialog).getByLabelText(/^Person/), { target: { value: PERSON } });
    fireEvent.change(within(dialog).getByLabelText(/^Until/), { target: { value: '2027-12-01' } });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Safeguarding lead' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Name approver' }));
    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith(
        APPROVERS,
        expect.objectContaining({ family: 'guardian_review', person_id: PERSON }),
        expect.anything()
      )
    );
    cleanup();

    auth.grantSchools = [SCHOOL];
    // The named person's menu asks the reviewers' list, which admits only a named one.
    const list = vi.spyOn(sharedBackend, 'get').mockResolvedValue({ data: { items: [], next_cursor: null } } as never);
    render(
      <MemoryRouter>
        <DropdownMenu>
          <DropdownMenuTrigger>account</DropdownMenuTrigger>
          <DropdownMenuContent>
            <GuardianReviewsMenuItem />
          </DropdownMenuContent>
        </DropdownMenu>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText('account'));
    expect(await screen.findByRole('menuitem', { name: 'Guardian reviews' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(
      expect.stringContaining('/guardian-reviews'),
      expect.anything()
    );
    list.mockRestore();
  });
});
