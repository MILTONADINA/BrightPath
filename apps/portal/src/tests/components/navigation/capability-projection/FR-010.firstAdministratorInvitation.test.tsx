/**
 * Feature 41 FR-010.b: a grant-only platform operator sets up a tenant and
 * invites its first administrator without typing an identifier. The real
 * provisioning and invitation pages, route guards, API clients, capability hook
 * and projection store; only the signed-in operator, the step-up ceremony, the
 * page shell and the transport are stubbed. The transport answers only ids the
 * server can emit.
 */
import { webcrypto } from 'node:crypto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  interceptors: { response: { use: () => 0 } },
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));
vi.mock('@/lib/web-session/step-up-broker', () => ({
  withStepUp: (_purpose: string, run: () => unknown) => run(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'operator-1' }, profile: { id: 'operator-1', tenant_id: null }, roles: [], isLoading: false,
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
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import AdministratorInvitationPage from '@/pages/identity/AdministratorInvitationPage';
import ProvisioningStatusPage from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPage';
import { emittable, stagingFor } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';

const PROVISIONING = '/platform-admin/tenants/provisioning';
const INVITE = '/platform-admin/administrator-invitations';
const TENANT = '5e1f0001-0000-4000-8000-000000000001';
const SCHOOL = '5e1f0002-0000-4000-8000-000000000001';
const PROVISION = 'BP-TENANT-PROVISION-001';
const INVITE_ID = 'identity.platform_administrator.invitation_issue';
const LINK = 'Invite the first administrator';

function serves(grants: string[]) {
  const ids = emittable(grants);
  expect([...ids].sort()).toEqual([...grants].sort());
  http.get.mockImplementation(async (url: string) => {
    if (url !== '/me/capabilities') throw new Error(`unexpected ${url}`);
    return {
      data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...ids].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      },
    };
  });
  http.post.mockImplementation(async (url: string) => {
    if (url === '/platform/tenants/provision') {
      return {
        data: {
          tenant_id: TENANT, organization_ids: [SCHOOL], state: 'COMMITTED', recovery_hint: null,
          owner_state: 'INVITATION_UNUSABLE', owner_invitation_expires_at: null,
        },
      };
    }
    if (url === `/platform/tenants/${TENANT}/administrator-invitations`) {
      return {
        data: {
          id: 'invitation-1', state: 'pending', version: 1, expires_at: '2026-12-28T12:00:00Z', link_shown: false,
        },
      };
    }
    throw new Error(`unexpected ${url}`);
  });
}

function app(start: string | { pathname: string; state: unknown }) {
  const guarded = (path: string, page: JSX.Element) => (
    <Route path={path} element={<RBACRoute path={path}>{page}</RBACRoute>} />
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            {guarded(PROVISIONING, <ProvisioningStatusPage />)}
            {guarded(INVITE, <AdministratorInvitationPage />)}
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function provision() {
  app(PROVISIONING);
  fireEvent.change(await screen.findByLabelText(/Owner work email/), { target: { value: 'synthetic.owner@example.org' } });
  fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'KE' } });
  fireEvent.change(screen.getByLabelText(/Institution type/), { target: { value: 'secondary_school' } });
  fireEvent.change(screen.getByLabelText(/School name/), { target: { value: 'Synthetic school' } });
  fireEvent.click(screen.getByLabelText(/accepted the legal terms/));
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
  expect(await screen.findByText(`School: ${SCHOOL}`)).toBeInTheDocument();
}

const sendButton = () => screen.getByRole('button', { name: 'Invite administrator' });
const noIdentifierField = () => {
  expect(screen.queryByLabelText(/Tenant ID/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Leaf school ID/)).not.toBeInTheDocument();
};

beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  __resetProjectionStoreForTests();
  http.get.mockReset();
  http.post.mockReset();
});

describe('FR-010.b the first administrator of a tenant just set up', () => {
  it('is invited by following the link, with only an email typed', async () => {
    // Exactly what a non-restricted stack answers a bootstrap operator.
    serves([...stagingFor('platform_operator')]);
    await provision();
    fireEvent.click(await screen.findByRole('link', { name: LINK }));
    fireEvent.change(await screen.findByLabelText(/Administrator email/), { target: { value: 'admin@example.org' } });
    noIdentifierField();
    fireEvent.click(sendButton());
    expect(await screen.findByText('Invitation recorded.')).toBeInTheDocument();
    const [url, body] = http.post.mock.calls[1];
    expect(url).toBe(`/platform/tenants/${TENANT}/administrator-invitations`);
    expect(body).toEqual({ intent_id: expect.any(String), leaf_school_id: SCHOOL, contact_email: 'admin@example.org' });
  });

  it('offers no link to an operator whose grants do not include inviting', async () => {
    serves([PROVISION]);
    await provision();
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(screen.queryByRole('link', { name: LINK })).not.toBeInTheDocument();
  });
});

describe('FR-010.b the invitation page without a provisioned tenant', () => {
  it.each([
    ['opened from the menu', INVITE],
    ['given values that are not identifiers', { pathname: INVITE, state: { tenantId: 'tenant', schoolId: 'school' } }],
    ['given a tenant and no school', { pathname: INVITE, state: { tenantId: TENANT } }],
  ])('%s: says where to start, links there, and cannot send', async (_name, start) => {
    serves([PROVISION, INVITE_ID]);
    app(start);
    expect(await screen.findByText(/Open this from a tenant you provisioned/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Go to tenant provisioning' })).toHaveAttribute('href', PROVISIONING);
    noIdentifierField();
    expect(screen.queryByLabelText(/Administrator email/)).not.toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
    expect(http.post).not.toHaveBeenCalled();
  });
});
