/**
 * Feature 41 FR-009e / AS-UX9e-1: the recorded tenant owner, who holds no role
 * label, follows the sidebar entry, confirms the step-up and renames or
 * archives a school. The real sidebar, route guard, capability hook, projection
 * store and screen; only the signed-in user, the step-up ceremony and the
 * transport are stubbed. The backend double answers "not granted" until the
 * step-up is taken, as the real one does.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  elevated: false,
  get: vi.fn(),
  post: vi.fn(),
  requestStepUp: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: 'tenant-1' },
    // An invitation-path owner holds grants only: no role label at all.
    getCurrentTenantId: () => 'tenant-1',
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    signOut: vi.fn(),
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
vi.mock('@/lib/web-session/session-mode', () => ({
  isBffSessionMode: () => true,
  getPortalSessionMode: () => 'bff',
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { StepUpContext } from '@/components/web-session/stepUpContext';
import SchoolTopologySettingsPage from '@/pages/tenancy-lifecycle/SchoolTopologySettingsPage';
import { __resetProjectionStoreForTests } from './capabilityProjectionStore';

import { AddressPage, DomainPage } from '@/pages/tenancy-lifecycle/organization/TenantClaimsPage';
import { CancelServicePage, ServiceHistoryPage } from '@/pages/tenancy-lifecycle/organization/OwnerServicePage';

const sub = '11111111-1111-4111-8111-111111111111';
const review = {
  tenant_id: 'tenant-1', tenant_name: 'Alpha', subscription_id: sub, policy_version: 7,
  earliest_effective_at: '2031-01-01T00:00:00.000Z', retained_paths: [],
  notice_ends_at: '2030-12-02T00:00:00.000Z', appeal_ends_at: '2030-11-16T00:00:00.000Z',
};
const TOPOLOGY = '/owner/schools/topology';
const OWNER_IDS = ['school.archive', 'school.rename', 'tenant.slug.claim'];
const STANDALONE = { id: 'school-1', name: 'Alpha School', type: 'school', parent_organization_id: null };
const GROUP = { id: 'group-1', name: 'North Group', type: 'group', parent_organization_id: null };
const MEMBER = { id: 'school-2', name: 'Beta School', type: 'school', parent_organization_id: 'group-1' };

const notGranted = { response: { status: 403, data: { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' } } };

function backend(ids: string[], nodes: object[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url === '/organization/school-topology') {
      if (!state.elevated) throw notGranted;
      return { data: { items: nodes, next_cursor: null } };
    }
    if (!state.elevated) throw notGranted;
    if (url.endsWith('/cancellations')) return { data: review };
    if (url.endsWith('/lifecycle')) return { data: { items: [], next_cursor: null } };
    const claim = url.endsWith('/slug-claims')
      ? { slug: 'alpha-school', state: 'reserved' }
      : { domain: 'alpha.example.org', challenge_ref: 'public-dns', state: 'pending' };
    if (url.endsWith('-claims')) return { data: {
      items: [{ ...claim, id: 'stored', tenant_id: 'tenant-1' }], next_cursor: null,
    } };
    throw new Error(`unexpected ${url}`);
  });
  state.post.mockImplementation(async (url: string) => {
    if (!state.elevated) throw notGranted;
    if (url.endsWith('/name-versions')) {
      return { data: { organization_id: 'school-1', display_name: 'Alpha Academy', version: 1 } };
    }
    return { data: { organization_id: 'school-2', archived_at: '2026-12-23T00:00:00Z' } };
  });
}

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StepUpContext.Provider
        value={{ requestStepUp: state.requestStepUp, runWithStepUp: (_purpose, run) => run() }}
      >
        <MemoryRouter initialEntries={[path]}>
          <AppSidebar />
          <Routes>
            <Route element={<ProtectedRoute />}>
              {Object.entries({ domain: AddressPage, 'custom-domain': DomainPage,
                cancellation: CancelServicePage, lifecycle: ServiceHistoryPage }).map(([suffix, Page]) => {
                const href = `/owner/settings/${suffix}`;
                return <Route key={href} path={href} element={<RBACRoute path={href}><Page /></RBACRoute>} />;
              })}
              <Route
                path={TOPOLOGY}
                element={<RBACRoute path={TOPOLOGY}><SchoolTopologySettingsPage /></RBACRoute>}
              />
            </Route>
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </StepUpContext.Provider>
    </QueryClientProvider>,
  );
}

async function followEntryAndConfirm() {
  fireEvent.click((await screen.findAllByRole('link', { name: /School records/i }))[0]);
  const confirm = await screen.findByRole('button', { name: 'Confirm identity' });
  expect(state.get).not.toHaveBeenCalledWith('/organization/school-topology', expect.anything());
  fireEvent.click(confirm);
  await waitFor(() => expect(state.requestStepUp).toHaveBeenCalledWith('TENANT_LIFECYCLE'));
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.elevated = false;
  state.get.mockReset();
  state.post.mockReset();
  state.requestStepUp.mockReset();
  state.requestStepUp.mockImplementation(async () => {
    state.elevated = true;
    return true;
  });
});

describe('FR-009e the recorded owner reaches the school screens', () => {
  it.each([
    ['tenant.slug.claim', 'Web address', 'alpha-school', 'Confirm address', 'slug-claims/stored/confirm'],
    ['tenant.domain.claim', 'Custom domain', 'public-dns', 'Verify', 'domain-claims/stored/verify'],
    ['tenant.lifecycle.read', 'Service history', 'No lifecycle events have been recorded for this tenant.', '', ''],
    ['tenant.cancel', 'Cancel service', 'Review cancellation', 'Review cancellation', 'cancellations'],
  ])('FR-017b AC1 opens %s with stored details only after step-up', async (id, label, copy, action, path) => {
    backend([id], []);
    open('/start');
    fireEvent.click((await screen.findAllByRole('link', { name: new RegExp(label, 'i') }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm identity' }));
    expect((await screen.findAllByText(copy))[0]).toBeInTheDocument();
    if (!action) return;
    fireEvent.click(screen.getByRole('button', { name: action }));
    if (id === 'tenant.cancel') {
      const modal = within(await screen.findByRole('dialog'));
      expect(modal.queryByLabelText(/subscription id|policy version/i)).toBeNull();
      expect(modal.getByText(/Under policy 7/)).toHaveTextContent(new Date(review.earliest_effective_at).toLocaleString());
      expect(modal.getByText(/Under policy 7/)).toHaveTextContent(`notice ends ${new Date(review.notice_ends_at).toLocaleString()}`);
      expect(modal.getByText(/Under policy 7/)).toHaveTextContent('Data export stays open, also after that date.');
      fireEvent.change(modal.getByLabelText(/Reason/), { target: { value: 'Closing school' } });
      fireEvent.change(modal.getByRole('textbox', { name: /Alpha|confirm/i }), { target: { value: 'Alpha' } });
      fireEvent.click(modal.getByRole('button', { name: 'Cancel service' }));
    }
    await waitFor(() => expect(state.post).toHaveBeenCalledWith(
      `/platform/tenants/tenant-1/${path}`,
      expect.objectContaining(id === 'tenant.cancel'
        ? { subscription_id: sub, policy_version: 7, reason: 'Closing school' }
        : action === 'Verify' ? { challenge_ref: 'public-dns' } : { intent_id: expect.any(String) }),
      expect.anything(),
    ));
  });

  it('AS-UX9e-1 renames a standalone school from the sidebar entry', async () => {
    backend(OWNER_IDS, [STANDALONE]);
    open('/start');
    await followEntryAndConfirm();
    const rename = await screen.findByRole('button', { name: 'Rename Alpha School' });
    // The backend refuses to archive a standalone school, so the screen does not offer it.
    expect(screen.getByRole('button', { name: 'Archive Alpha School' })).toBeDisabled();
    fireEvent.click(rename);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/New school name/), { target: { value: 'Alpha Academy' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save name' }));
    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith(
        '/organization/schools/school-1/name-versions',
        expect.anything(),
        expect.anything(),
      ),
    );
  });

  it('AS-UX9e-1 archives a school of a group from the sidebar entry', async () => {
    backend(OWNER_IDS, [GROUP, MEMBER]);
    open('/start');
    await followEntryAndConfirm();
    fireEvent.click(await screen.findByRole('button', { name: 'Archive Beta School' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'Closed for good' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Beta School|confirm/i }), {
      target: { value: 'Beta School' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Archive school' }));
    await waitFor(() =>
      expect(state.post).toHaveBeenCalledWith(
        '/organization/schools/school-2/archive',
        expect.anything(),
        expect.anything(),
      ),
    );
  });

  it('AS-UX9e-1 keeps the screen closed when the step-up is not granted', async () => {
    backend(OWNER_IDS, [STANDALONE]);
    state.requestStepUp.mockImplementation(async () => false);
    open(TOPOLOGY);
    const confirm = await screen.findByRole('button', { name: 'Confirm identity' });
    expect(screen.getByText(/Confirm it is you/)).toBeInTheDocument();
    // Not stepped up is never shown as "no access".
    expect(screen.queryByText(/do not have (access|permission)/i)).not.toBeInTheDocument();
    fireEvent.click(confirm);
    await waitFor(() => expect(state.requestStepUp).toHaveBeenCalled());
    expect(state.get).not.toHaveBeenCalledWith('/organization/school-topology', expect.anything());
  });

  it('AS-UX9e-1 asks to confirm again, not "no access", once the step-up has lapsed', async () => {
    backend(OWNER_IDS, [STANDALONE]);
    state.requestStepUp.mockImplementationOnce(async () => true);
    open(TOPOLOGY);
    // The ceremony answered, yet the server does not hold the elevation any more.
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm identity' }));
    await waitFor(() =>
      expect(state.get).toHaveBeenCalledWith('/organization/school-topology', expect.anything()),
    );
    // The screen's own heading is up, so what follows is the screen and not the gate.
    await screen.findByRole('heading', { name: 'Schools and groups' });
    await waitFor(() => expect(screen.queryByLabelText('Loading schools')).not.toBeInTheDocument());
    expect(screen.queryByText('This action is not available for your account.')).not.toBeInTheDocument();
    expect(screen.getByText(/Confirm it is you/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm identity' }));
    expect(await screen.findByRole('button', { name: 'Rename Alpha School' })).toBeInTheDocument();
  });

  it('AS-UX9e-1 shows an administrator who is not the owner no entry and no screen', async () => {
    backend(['BP-GRANT-REVOKE-001'], [STANDALONE]);
    open(TOPOLOGY);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /School records/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm identity' })).not.toBeInTheDocument();
  });
});
