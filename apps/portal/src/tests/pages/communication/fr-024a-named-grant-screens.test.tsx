/**
 * features/feature-09 FR-024.a: the moderation workspace and the emergency
 * console are reachable by the holder of the named school grant. Real root
 * guard, route guard, sidebar, projection store and pages; only the signed-in
 * user and the transport are stubbed. The person has no role label.
 *
 * The transport answers the named ids as the server publishes them
 * (staging-release-catalogue.adapter.ts, FR-009a); every id used here is a row
 * of school-capability.catalogue.ts.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  roles: [] as { role: string }[],
  school: null as string | null,
  projection: vi.fn(),
  api: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: state.roles,
    grantSchools: [],
    isLoading: false,
    getCurrentOrganizationId: () => state.school,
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
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.projection, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.api, post: vi.fn(), patch: vi.fn() } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import EmergencyConsolePage from '@/pages/communication/emergency/EmergencyConsolePage';
import ModerationWorkspacePage from '@/pages/communication/moderation/ModerationWorkspacePage';

const MODERATION = '/communication/moderation';
const EMERGENCY = '/communication/emergency';
const NOT_AUTHORITY = 'You are not a named emergency authority for this school.';
const NO_ACCESS = 'You do not have access to this area.';
const LOAD_FAILED = 'Could not load. Try again.';
const OPEN_BY_LINK = 'Open a case from the link you were sent.';
const CASES = '/communication/moderation/cases';
const REPORT = '33333333-3333-4333-8333-333333333333';
const VIEW_ONLY = ['communication.moderation.view', 'BP-GRANT-REVOKE-001'];

function answer(ids: string[]) {
  return {
    data: {
      release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
      items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
      meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
    },
  };
}
const serves = (ids: string[]) => state.projection.mockResolvedValue(answer(ids));

function Shell() {
  return (<><AppSidebar /><Outlet /></>);
}

function app(start = '/start') {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route path="/start" element={<AppSidebar />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              <Route path={MODERATION} element={<RBACRoute path={MODERATION}><ModerationWorkspacePage /></RBACRoute>} />
              <Route path={EMERGENCY} element={<RBACRoute path={EMERGENCY}><EmergencyConsolePage /></RBACRoute>} />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const linked = () => screen.queryAllByRole('link').map((anchor) => anchor.getAttribute('href'));

async function follow(href: string) {
  await waitFor(() => expect(linked()).toContain(href));
  const anchor = screen.getAllByRole('link').find((candidate) => candidate.getAttribute('href') === href);
  fireEvent.click(anchor as HTMLElement);
}

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.roles = [];
  state.school = '11111111-1111-4111-8111-111111111111';
  state.projection.mockReset();
  state.api.mockReset();
  state.api.mockResolvedValue({ data: { items: [], nextCursor: null } });
});

describe('FR-024.a named-grant communication screens', () => {
  it('(a) a moderation grant holder sees the entry and opens the workspace', async () => {
    serves(['communication.moderation.view', 'communication.moderation.triage']);
    app();
    await follow(MODERATION);
    expect(await screen.findByRole('heading', { name: 'Moderation' })).toBeInTheDocument();
    expect(await screen.findByText('No cases here.')).toBeInTheDocument();
    expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
    expect(linked()).not.toContain(EMERGENCY);
  });

  it('(a) a triage holder without view sees the entry and the case list', async () => {
    serves(['communication.moderation.triage']);
    app();
    await follow(MODERATION);
    expect(await screen.findByText('No cases here.')).toBeInTheDocument();
    expect(state.api).toHaveBeenCalledWith(CASES, expect.anything());
  });

  it('(a) a view-only holder opens the case he was sent, with no list and no entry', async () => {
    serves(VIEW_ONLY);
    state.api.mockResolvedValue({
      data: {
        report_id: REPORT, state: 'reported', purpose: 'abuse', reason_code: 'harassment',
        evidence_digest: 'sha256:abc', steps: [],
      },
    });
    app(`${MODERATION}?case=${REPORT}`);
    expect(await screen.findByText(/Evidence fingerprint/)).toBeInTheDocument();
    expect(state.api.mock.calls.map(([path]) => path)).toEqual([`${CASES}/${REPORT}`]);
    expect(screen.queryByRole('region', { name: 'Cases' })).not.toBeInTheDocument();
    await waitFor(() => expect(linked()).toContain('/admin/role-grants'));
    expect(linked()).not.toContain(MODERATION);
  });

  it.each(['', '?case=..%2F..%2Fme'])(
    '(b) a view-only holder without a case link (%s) gets no list and no request',
    async (query) => {
      serves(VIEW_ONLY);
      app(`${MODERATION}${query}`);
      expect(await screen.findByText(OPEN_BY_LINK)).toBeInTheDocument();
      await waitFor(() => expect(linked()).toContain('/admin/role-grants'));
      expect(linked()).not.toContain(MODERATION);
      expect(state.api).not.toHaveBeenCalled();
    },
  );

  it.each([
    'communication.emergency.exception',
    'communication.emergency.escalate',
    'communication.emergency.cancel',
    'communication.emergency.close',
  ])('(a) a holder of only %s sees the entry and opens the console', async (id) => {
    serves([id]);
    app();
    await follow(EMERGENCY);
    expect(await screen.findByRole('heading', { name: 'Emergency console' })).toBeInTheDocument();
    expect(screen.queryByText(NOT_AUTHORITY)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start alert' })).not.toBeInTheDocument();
  });

  it.each(['communication.emergency.initiate', 'communication.emergency.confirm'])(
    '(a) a holder of %s sees the entry and opens the console',
    async (id) => {
      serves([id]);
      app();
      await follow(EMERGENCY);
      expect(await screen.findByRole('heading', { name: 'Emergency console' })).toBeInTheDocument();
      expect(screen.queryByText(NOT_AUTHORITY)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Start alert' }) !== null).toBe(id.endsWith('initiate'));
      expect(linked()).not.toContain(MODERATION);
    },
  );

  it('(b) without a current school the grant opens nothing and no case is requested', async () => {
    state.school = null;
    serves(['communication.moderation.triage']);
    app();
    await follow(MODERATION);
    expect(await screen.findByText(NO_ACCESS)).toBeInTheDocument();
    expect(state.api).not.toHaveBeenCalled();
  });

  it('(b) a person without the grants sees no entry', async () => {
    serves(['BP-GRANT-REVOKE-001']);
    app();
    await waitFor(() => expect(linked()).toContain('/admin/role-grants'));
    expect(linked()).not.toContain(MODERATION);
    expect(linked()).not.toContain(EMERGENCY);
  });

  it.each([MODERATION, EMERGENCY])('(b) a person without the grants cannot open %s by address', async (href) => {
    serves(['BP-GRANT-REVOKE-001']);
    app(href);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
    expect(state.api).not.toHaveBeenCalled();
  });

  // The next cases reach the page through a role label's route list. The label
  // admits nothing on the page: every control there still comes from the grant.
  it.each([
    [MODERATION, NO_ACCESS],
    [EMERGENCY, NOT_AUTHORITY],
  ])('(b) a role-label case without the grant: %s refuses', async (href, refusal) => {
    state.roles = [{ role: 'school_admin' }];
    serves([]);
    app(href);
    expect(await screen.findByText(refusal)).toBeInTheDocument();
    expect(state.api).not.toHaveBeenCalled();
  });

  it.each([MODERATION, EMERGENCY])('(c) a role-label case, %s: a loading projection grants nothing', async (href) => {
    state.roles = [{ role: 'school_admin' }];
    state.projection.mockReturnValue(new Promise(() => undefined));
    app(href);
    expect(await screen.findByText(/Checking your (access|authority)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start alert' })).not.toBeInTheDocument();
    expect(state.api).not.toHaveBeenCalled();
  });

  it.each([
    [MODERATION, 'communication.moderation.triage', NO_ACCESS],
    [EMERGENCY, 'communication.emergency.initiate', NOT_AUTHORITY],
  ])('(d) a role-label case, %s: a failed read says so and retries', async (href, id, refusal) => {
    state.roles = [{ role: 'school_admin' }];
    state.projection.mockRejectedValue(new Error('network'));
    app(href);
    expect(await screen.findByText(LOAD_FAILED)).toBeInTheDocument();
    expect(screen.queryByText(refusal)).not.toBeInTheDocument();
    expect(state.api).not.toHaveBeenCalled();
    serves([id]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(LOAD_FAILED)).not.toBeInTheDocument());
    expect(await screen.findByRole('heading', { name: /Moderation|Emergency console/ })).toBeInTheDocument();
  });
});
